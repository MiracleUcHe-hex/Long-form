import { createHash, generateKeyPairSync, randomUUID } from "node:crypto";
import { expect, inject, test } from "vitest";
import { createOrg, createUser, db, uploadBuild, waitFor } from "../helpers/client";
import type { AppleAccount } from "../helpers/fakes";

async function setup() {
  const owner = await createUser();
  const orgId = await createOrg(owner, undefined, "team");
  const bundleId = `com.example.a${randomUUID().slice(0, 8)}`;
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const issuer = randomUUID();
  const key = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const apple = (patch: Partial<AppleAccount>) => fetch(`${inject("appleUrl")}/__control`, { method: "POST", body: JSON.stringify({ issuer, ...patch }) });
  await apple({ keyId: "KEYID12345", publicKey: publicKey.export({ type: "spki", format: "pem" }).toString(), apps: [{ id: "app1", bundleId }] });
  const connect = (over: object = {}) => owner.browser.call("PUT", `/orgs/${orgId}/integrations/apple`, { issuer_id: issuer, key_id: "KEYID12345", team_id: "ABCDE12345", private_key: key, ...over });
  const release = async (versionId: string | null, appId: string, method = "app_store") => (await owner.browser.call<{ id: string }>("POST", `/orgs/${orgId}/distribution`, { application_id: appId, app_version_id: versionId, method, recipient_name: "Buyer" })).body.id;
  const record = async (id: string) => (await db.from("distribution_records").select("*").eq("id", id).single()).data!;
  const sync = async () => {
    const { data: before } = await db.from("apple_integrations").select("last_synced_at").eq("organization_id", orgId).single();
    expect((await owner.browser.call("POST", `/orgs/${orgId}/integrations/apple/sync`)).status).toBe(200);
    await waitFor("sync", async () => {
      const { data } = await db.from("apple_integrations").select("last_synced_at").eq("organization_id", orgId).single();
      return data?.last_synced_at !== before?.last_synced_at;
    });
  };
  const deliver = (id: string) => owner.browser.call("POST", `/orgs/${orgId}/distribution/${id}/deliver`);
  return { owner, orgId, bundleId, issuer, key, apple, connect, release, record, sync, deliver };
}

test("connecting verifies the key with Apple and stores it encrypted", async () => {
  const t = await setup();
  expect((await t.connect({ private_key: "not a key" })).body.error?.code).toBe("INVALID_KEY");
  const rsa = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" });
  expect((await t.connect({ private_key: rsa })).body.error?.code).toBe("INVALID_KEY");
  const stranger = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ type: "pkcs8", format: "pem" });
  expect((await t.connect({ private_key: stranger })).body.error?.code).toBe("APPLE_REJECTED");
  expect((await db.from("apple_integrations").select("id").eq("organization_id", t.orgId)).data).toEqual([]);

  const response = await t.connect();
  expect(response.status).toBe(200);
  const { data } = await db.from("apple_integrations").select("*, apple_integration_credentials(encrypted_private_key)").eq("organization_id", t.orgId).single();
  expect(data).toMatchObject({ status: "connected", app_count: 1, capabilities: { apps: true, builds: true, users: false } });
  const stored = data!.apple_integration_credentials!.encrypted_private_key;
  expect(stored).toMatch(/^v1\./);
  expect(stored).not.toContain("PRIVATE");
  const page = await (await t.owner.browser.fetch(`/org/${t.orgId}/integrations`)).text();
  expect(page).not.toContain(t.key.split("\n")[1]);
  expect(page).not.toContain(stored);

  expect((await t.owner.browser.call("DELETE", `/orgs/${t.orgId}/integrations/apple`)).status).toBe(200);
  expect((await db.from("apple_integration_credentials").select("*").eq("organization_id", t.orgId)).data).toEqual([]);
});

test("a build is delivered unchanged and its status comes only from Apple", async () => {
  const t = await setup();
  const build = await uploadBuild(t.owner, t.orgId, { bundleId: t.bundleId, version: "3.0.0", build: "7" });
  const id = await t.release(build.app_version_id, build.application_id!);
  expect((await t.deliver(id)).body.error?.code).toBe("NOT_CONNECTED");
  await t.connect();
  expect((await t.deliver(id)).status).toBe(200);
  expect((await t.deliver(id)).status).toBe(409);
  await waitFor("delivery", async () => (await t.record(id)).delivered_at);
  const account = (await (await fetch(`${inject("appleUrl")}/__control?issuer=${t.issuer}`)).json()) as AppleAccount;
  expect(account.delivered).toEqual([{ sha256: createHash("sha256").update(build.file).digest("hex"), attributes: { cfBundleShortVersionString: "3.0.0", cfBundleVersion: "7", platform: "IOS" } }]);
  expect(await t.record(id)).toMatchObject({ status: "ready_for_submission", apple_confirmed_at: null });

  // Nobody can set the status by hand.
  await t.owner.browser.call("PATCH", `/orgs/${t.orgId}/distribution/${id}`, { status: "available", notes: "x" });
  expect((await t.record(id)).status).toBe("ready_for_submission");
  const forced = await db.from("distribution_records").update({ status: "approved" }).eq("id", id);
  expect(forced.error?.code).toBe("23514");
  expect((await db.rpc("set_distribution_status", { p_record: id, p_status: "approved", p_source: "user" })).error?.hint).toBe("APPLE_ONLY");

  // A different build of the same version says nothing about ours.
  await t.apple({ versions: [{ appId: "app1", version: "3.0.0", build: "8", state: "READY_FOR_DISTRIBUTION" }] });
  await t.sync();
  expect((await t.record(id)).status).toBe("ready_for_submission");
  for (const [state, status] of [["WAITING_FOR_REVIEW", "submitted"], ["IN_REVIEW", "in_review"], ["PENDING_DEVELOPER_RELEASE", "approved"], ["READY_FOR_DISTRIBUTION", "available"]]) {
    await t.apple({ versions: [{ appId: "app1", version: "3.0.0", build: "7", state }] });
    await t.sync();
    expect(await t.record(id)).toMatchObject({ status, apple_state: state });
  }
  expect((await t.record(id)).release_date).not.toBeNull();
  const { data: events } = await db.from("distribution_events").select("to_status, source").eq("distribution_record_id", id).order("created_at");
  expect(events!.filter((e) => e.source === "apple").map((e) => e.to_status)).toEqual(["submitted", "in_review", "approved", "available"]);
  const { data: notes } = await db.from("notifications").select("type").eq("user_id", t.owner.id).eq("type", "distribution.approved");
  expect(notes).toHaveLength(1);
});

test("rejections, beta status and processing failures reach the release", async () => {
  const t = await setup();
  await t.connect();
  const build = await uploadBuild(t.owner, t.orgId, { bundleId: t.bundleId, version: "1.0.0", build: "1" });
  const [store, beta] = [await t.release(build.app_version_id, build.application_id!), await t.release(build.app_version_id, build.application_id!, "testflight")];
  await t.apple({ versions: [{ appId: "app1", version: "1.0.0", build: "1", state: "REJECTED" }], beta: [{ appId: "app1", version: "1.0.0", build: "1", state: "IN_BETA_TESTING" }] });
  await t.sync();
  expect(await t.record(store)).toMatchObject({ status: "rejected", error_message: expect.stringContaining("Rejected") });
  expect(await t.record(beta)).toMatchObject({ status: "available" });

  const next = await uploadBuild(t.owner, t.orgId, { bundleId: t.bundleId, version: "1.0.1", build: "2" });
  const failing = await t.release(next.app_version_id, next.application_id!);
  await t.deliver(failing);
  await waitFor("delivery", async () => (await t.record(failing)).delivered_at);
  await t.apple({ uploadState: { state: "FAILED", errors: [{ description: "Missing purpose string." }] } });
  await t.sync();
  expect(await t.record(failing)).toMatchObject({ status: "failed", error_message: expect.stringContaining("Missing purpose string."), delivered_at: null });
});

test("builds signed by another team or for another purpose are not delivered", async () => {
  const t = await setup();
  await t.connect();
  const other = await uploadBuild(t.owner, t.orgId, { bundleId: t.bundleId, build: "1", profile: { TeamIdentifier: ["ZZZZZ99999"] } });
  expect((await t.deliver(await t.release(other.app_version_id, other.application_id!))).body.error?.code).toBe("TEAM_MISMATCH");
  const adhoc = await uploadBuild(t.owner, t.orgId, { bundleId: t.bundleId, build: "2", profile: { ProvisionedDevices: ["00008110-0000000000000001"] } });
  expect((await t.deliver(await t.release(adhoc.app_version_id, adhoc.application_id!))).body.error?.code).toBe("WRONG_SIGNING");
});

test("a build changed in storage after validation is not delivered", async () => {
  const t = await setup();
  await t.connect();
  const build = await uploadBuild(t.owner, t.orgId, { bundleId: t.bundleId });
  const id = await t.release(build.app_version_id, build.application_id!);
  await db.storage.from("ipa-files").update(build.storage_path, Buffer.from("tampered"), { contentType: "application/octet-stream" });
  await t.deliver(id);
  await waitFor("failure", async () => (await t.record(id)).status === "failed");
  expect((await t.record(id)).error_message).toMatch(/no longer matches/);
  const account = (await (await fetch(`${inject("appleUrl")}/__control?issuer=${t.issuer}`)).json()) as AppleAccount;
  expect(account.delivered ?? []).toEqual([]);
});

test("a revoked key is reported on the integration", async () => {
  const t = await setup();
  await t.connect();
  await t.apple({ keyId: "REVOKED000" });
  await t.owner.browser.call("POST", `/orgs/${t.orgId}/integrations/apple/sync`);
  const row = await waitFor("error", async () => (await db.from("apple_integrations").select("status, last_error").eq("organization_id", t.orgId).eq("status", "error").maybeSingle()).data);
  expect(row.last_error).toMatch(/rejected the API key/);
});

test("a build uploaded to a draft release attaches itself", async () => {
  const t = await setup();
  const first = await uploadBuild(t.owner, t.orgId, { bundleId: t.bundleId, build: "1" });
  const draft = await t.release(null, first.application_id!, "custom_app");
  expect((await t.record(draft)).status).toBe("draft");
  const patch = (body: object) => t.owner.browser.call("PATCH", `/orgs/${t.orgId}/distribution/${draft}`, body);
  await patch({ notes: "Keep me" });
  await patch({ app_version_id: first.app_version_id });
  expect(await t.record(draft)).toMatchObject({ notes: "Keep me", recipient_name: "Buyer", app_version_id: first.app_version_id });
  const next = await uploadBuild(t.owner, t.orgId, { bundleId: t.bundleId, build: "2" }, { distribution_record_id: draft });
  expect(await t.record(draft)).toMatchObject({ status: "ready_for_submission", app_version_id: next.app_version_id });
});
