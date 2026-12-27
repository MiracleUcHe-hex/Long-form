import { createHash } from "node:crypto";
import { beforeAll, expect, test } from "vitest";
import { addMember, createOrg, createUser, db, transfer, uploadBuild, waitFor, type Ticket, type User } from "../helpers/client";
import { buildIpa, zip } from "../helpers/ipa";

let owner: User, orgId: string;
beforeAll(async () => { owner = await createUser(); orgId = await createOrg(owner, undefined, "team"); });

test("a build is uploaded, validated and turned into an application", async () => {
  const upload = await uploadBuild(owner, orgId, { bundleId: "com.example.first", version: "2.1.0", build: "42", name: "First App" });
  expect(upload).toMatchObject({ status: "completed", sha256: createHash("sha256").update(upload.file).digest("hex") });
  const { data: app } = await db.from("applications").select("*, app_versions!app_versions_application_fkey(*)").eq("id", upload.application_id!).single();
  expect(app).toMatchObject({ name: "First App", bundle_identifier: "com.example.first", organization_id: orgId, current_version_id: upload.app_version_id });
  expect(app!.app_versions[0]).toMatchObject({ version: "2.1.0", build_number: "42", minimum_os_version: "16.0", signing: { type: "app_store", team_id: "ABCDE12345" } });
  const { data: icon } = await db.storage.from("app-icons").download(app!.icon_path!);
  expect(Buffer.from(await icon!.arrayBuffer()).subarray(1, 4).toString()).toBe("PNG");
  const { data: notes } = await db.from("notifications").select("type").eq("user_id", owner.id);
  expect(notes!.map((n) => n.type)).toEqual(expect.arrayContaining(["upload.finished"]));

  // The download is the same file, and it is logged.
  const redirect = await owner.browser.fetch(`/api/orgs/${orgId}/versions/${upload.app_version_id}`);
  expect(redirect.status).toBe(307);
  const downloaded = Buffer.from(await (await fetch(redirect.headers.get("location")!)).arrayBuffer());
  expect(downloaded.equals(upload.file)).toBe(true);
  const { data: logs } = await db.from("audit_logs").select("action").eq("organization_id", orgId);
  expect(logs).toContainEqual({ action: "version.downloaded" });
});

test("new versions join the same application, duplicates are refused", async () => {
  const id = "com.example.versions";
  const first = await uploadBuild(owner, orgId, { bundleId: id, version: "1.0.0", build: "1" });
  const second = await uploadBuild(owner, orgId, { bundleId: id, version: "1.1.0", build: "2" });
  expect(second.application_id).toBe(first.application_id);
  const again = await uploadBuild(owner, orgId, { bundleId: id, version: "1.1.0", build: "2", name: "Changed" });
  expect(again.status).toBe("failed");
  expect(again.error_message).toMatch(/already/i);
  const wrongApp = await uploadBuild(owner, orgId, { bundleId: "com.example.unrelated" }, { application_id: first.application_id! });
  expect(wrongApp.status).toBe("failed");

  // Deleting a version removes its file; deleting the app removes the rest.
  expect((await owner.browser.call("DELETE", `/orgs/${orgId}/versions/${second.app_version_id}`)).status).toBe(200);
  expect((await db.storage.from("ipa-files").info(second.storage_path)).data).toBeNull();
  const { data: app } = await db.from("applications").select("current_version_id").eq("id", first.application_id!).single();
  expect(app?.current_version_id).toBe(first.app_version_id);
  expect((await owner.browser.call("DELETE", `/orgs/${orgId}/apps/${first.application_id}`)).status).toBe(200);
  expect((await db.storage.from("ipa-files").info(first.storage_path)).data).toBeNull();
});

test("files that only look like an IPA are rejected, deleted and explained", async () => {
  const cases = {
    "plain text": Buffer.from("this is not an archive".repeat(20)),
    "zip without an app": await zip({ "readme.txt": Buffer.from("hello") }),
    "script instead of a binary": await buildIpa({ executable: Buffer.from("#!/bin/sh\nrm -rf /\n") }),
    "simulator build": await buildIpa({ info: { CFBundleSupportedPlatforms: ["iPhoneSimulator"] } }),
  };
  for (const [name, file] of Object.entries(cases)) {
    const upload = await uploadBuild(owner, orgId, file);
    expect([name, upload.status, Boolean(upload.error_message)]).toEqual([name, "failed", true]);
    await waitFor("file removal", async () => (await db.from("ipa_uploads").select("file_deleted_at").eq("id", upload.id).single()).data?.file_deleted_at);
    expect((await db.storage.from("ipa-files").info(upload.storage_path)).data).toBeNull();
  }
  const { data: notes } = await db.from("notifications").select("type").eq("user_id", owner.id).eq("type", "upload.failed");
  expect(notes!.length).toBeGreaterThanOrEqual(4);
});

test("requests that break the limits are refused before any bytes are sent", async () => {
  const create = (body: object) => owner.browser.call("POST", `/orgs/${orgId}/uploads`, body);
  expect((await create({ file_name: "app.zip", file_size: 100 })).status).toBe(422);
  expect((await create({ file_name: "app.ipa", file_size: 0 })).status).toBe(422);
  expect((await create({ file_name: "app.ipa", file_size: 60 * 1024 * 1024 })).body.error?.code).toBe("FILE_TOO_LARGE");
  const small = await createOrg(owner);
  const { data: free } = await db.from("plans").select("*").eq("code", "free").single();
  let result;
  const size = Math.min(free!.max_upload_bytes, 50 * 1024 * 1024);
  for (let used = 0; used <= free!.max_storage_bytes; used += size) result = await owner.browser.call("POST", `/orgs/${small}/uploads`, { file_name: "a.ipa", file_size: size });
  expect(result!.body.error?.code).toBe("PLAN_LIMIT"); // unfinished reservations count too
});

test("an upload cannot be finished early, faked, replaced or reused", async () => {
  const file = await buildIpa({ bundleId: "com.example.swap" });
  const ticket = async (size = file.length) => (await owner.browser.call<Ticket>("POST", `/orgs/${orgId}/uploads`, { file_name: "a.ipa", file_size: size })).body;
  const early = await ticket();
  expect((await owner.browser.call("POST", `/orgs/${orgId}/uploads/${early.id}/complete`)).body.error?.code).toBe("NOT_UPLOADED");
  await expect(transfer({ ...early, path: `${orgId}/other.ipa` }, file)).rejects.toThrow(); // the token is bound to one path
  await expect(transfer({ ...early, token: "forged" }, file)).rejects.toThrow();
  expect((await owner.browser.call("POST", `/orgs/${orgId}/uploads/${early.id}/cancel`)).status).toBe(200);
  expect((await owner.browser.call("POST", `/orgs/${orgId}/uploads/${early.id}/complete`)).status).toBe(409);

  const lied = await ticket(file.length + 1);
  await transfer(lied, file);
  expect((await owner.browser.call("POST", `/orgs/${orgId}/uploads/${lied.id}/complete`)).body.error?.code).toBe("SIZE_MISMATCH");

  const done = await uploadBuild(owner, orgId, file);
  expect(done.status).toBe("completed");
  await expect(transfer(done.ticket, await buildIpa({ name: "Swapped" }))).rejects.toThrow();
  const { data } = await db.storage.from("ipa-files").download(done.storage_path);
  expect(Buffer.from(await data!.arrayBuffer()).equals(file)).toBe(true);
});

test("each permission unlocks exactly its own actions", async () => {
  const build = await uploadBuild(owner, orgId, { bundleId: "com.example.permissions" });
  const uploader = await addMember(orgId, ["apps.upload"]);
  const downloader = await addMember(orgId, ["apps.download"]);
  const version = `/api/orgs/${orgId}/versions/${build.app_version_id}`;
  expect((await uploadBuild(uploader, orgId, { bundleId: "com.example.permissions", build: "2" })).status).toBe("completed");
  expect((await uploader.browser.fetch(version)).status).toBe(403);
  expect((await downloader.browser.fetch(version)).status).toBe(307);
  expect((await downloader.browser.fetch(version, { method: "DELETE" })).status).toBe(403);
});
