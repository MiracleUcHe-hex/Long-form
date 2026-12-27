import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, test } from "vitest";
import { addMember, Browser, createOrg, createUser, db, directDb, publicDb, uploadBuild, type User } from "../helpers/client";

// Two organizations, each with a real app, build, release, integration row and payment.
type Tenant = Awaited<ReturnType<typeof makeTenant>>;
async function makeTenant() {
  const owner = await createUser();
  const orgId = await createOrg(owner, undefined, "team");
  const upload = await uploadBuild(owner, orgId, { bundleId: `com.example.t${randomUUID().slice(0, 8)}` });
  expect(upload.status).toBe("completed");
  const release = await owner.browser.call<{ id: string }>("POST", `/orgs/${orgId}/distribution`, { application_id: upload.application_id, app_version_id: upload.app_version_id, method: "app_store" });
  const invite = await owner.browser.call<{ id: string }>("POST", `/orgs/${orgId}/invitations`, { email: `t-${randomUUID()}@example.test`, role: "member" });
  const { data: integration } = await db.from("apple_integrations").insert({ organization_id: orgId, status: "connected", key_id: "ABCDEFGHIJ", issuer_id: randomUUID() }).select("id").single();
  await db.from("apple_integration_credentials").insert({ integration_id: integration!.id, organization_id: orgId, encrypted_private_key: "v1.a.b.c" });
  const form = new FormData();
  form.set("file", new File([Buffer.from("%PDF-1.7\n%%EOF")], "certificate.pdf", { type: "application/pdf" }));
  const document = await (await owner.browser.fetch(`/api/orgs/${orgId}/documents`, { method: "POST", body: form })).json();
  const { data: doc } = await db.from("organization_documents").select("id").eq("organization_id", orgId).single();
  expect(doc, JSON.stringify(document)).not.toBeNull();
  const { data: member } = await db.from("organization_members").select("id").eq("organization_id", orgId).single();
  const { data: plan } = await db.from("plans").select("id").eq("code", "team").single();
  const reference = `idh_${randomUUID()}`;
  await db.from("payments").insert({ organization_id: orgId, plan_id: plan!.id, reference, amount_minor: 100, currency: "NGN" });
  return {
    owner, orgId, upload, reference, planId: plan!.id, appId: upload.application_id!, versionId: upload.app_version_id!, releaseId: release.body.id,
    inviteId: invite.body.id, documentId: doc!.id, memberId: member!.id,
  };
}

let a: Tenant, b: Tenant;
beforeAll(async () => { [a, b] = await Promise.all([makeTenant(), makeTenant()]); });

describe("API", () => {
  const release = { method: "app_store" };
  // Every organization endpoint: [method, path, body]
  const endpoints = (t: Tenant): [string, string, unknown?][] => [
    ["PATCH", "", { name: "Taken over" }], ["POST", "/verification"], ["POST", "/documents"], ["GET", `/documents/${t.documentId}`], ["DELETE", `/documents/${t.documentId}`],
    ["POST", "/invitations", { email: "x@example.test", role: "owner" }], ["DELETE", `/invitations/${t.inviteId}`],
    ["PATCH", `/members/${t.memberId}`, { role: "member" }], ["DELETE", `/members/${t.memberId}`],
    ["GET", "/uploads"], ["POST", "/uploads", { file_name: "a.ipa", file_size: 10 }], ["POST", `/uploads/${t.upload.id}/complete`], ["POST", `/uploads/${t.upload.id}/cancel`],
    ["DELETE", `/apps/${t.appId}`], ["GET", `/versions/${t.versionId}`], ["DELETE", `/versions/${t.versionId}`],
    ["POST", "/distribution", { ...release, application_id: t.appId }], ["PATCH", `/distribution/${t.releaseId}`, { notes: "x" }], ["DELETE", `/distribution/${t.releaseId}`], ["POST", `/distribution/${t.releaseId}/deliver`],
    ["PUT", "/integrations/apple", { issuer_id: randomUUID(), key_id: "ABCDEFGHIJ", private_key: "x" }], ["DELETE", "/integrations/apple"], ["POST", "/integrations/apple/sync"],
    ["POST", "/billing/checkout", { plan_id: t.planId }], ["POST", "/billing/verify", { reference: t.reference }], ["POST", "/billing/cancel"],
  ];

  test("another organization's address looks like it does not exist", async () => {
    for (const [method, path, body] of endpoints(b)) {
      const result = await a.owner.browser.call(method, `/orgs/${b.orgId}${path}`, body);
      expect([method, path, result.status]).toEqual([method, path, 404]);
    }
  });

  test("nobody gets in without a session", async () => {
    for (const [method, path, body] of endpoints(b)) {
      const result = await new Browser().call(method, `/orgs/${b.orgId}${path}`, body);
      expect([method, path, result.status]).toEqual([method, path, 401]);
    }
  });

  test("another organization's records cannot be reached through your own address", async () => {
    const mine = `/orgs/${a.orgId}`;
    const attempts: [string, string, unknown?][] = [
      ["GET", `/documents/${b.documentId}`], ["DELETE", `/documents/${b.documentId}`], ["PATCH", `/members/${b.memberId}`, { role: "member" }], ["DELETE", `/members/${b.memberId}`],
      ["POST", `/uploads/${b.upload.id}/complete`], ["DELETE", `/apps/${b.appId}`], ["GET", `/versions/${b.versionId}`], ["DELETE", `/versions/${b.versionId}`],
      ["POST", "/uploads", { file_name: "a.ipa", file_size: 10, application_id: b.appId }], ["POST", "/uploads", { file_name: "a.ipa", file_size: 10, distribution_record_id: b.releaseId }],
      ["POST", "/distribution", { ...release, application_id: b.appId }], ["POST", "/distribution", { ...release, application_id: a.appId, app_version_id: b.versionId }],
      ["PATCH", `/distribution/${b.releaseId}`, { notes: "x" }], ["PATCH", `/distribution/${a.releaseId}`, { app_version_id: b.versionId }], ["DELETE", `/distribution/${b.releaseId}`], ["POST", `/distribution/${b.releaseId}/deliver`],
      ["POST", "/billing/verify", { reference: b.reference }],
    ];
    for (const [method, path, body] of attempts) {
      const result = await a.owner.browser.call(method, mine + path, body);
      expect([method, path, result.status]).toEqual([method, path, 404]);
    }
    await a.owner.browser.call("DELETE", `${mine}/invitations/${b.inviteId}`);
    await a.owner.browser.call("POST", `${mine}/uploads/${b.upload.id}/cancel`);
    const { data: invite } = await db.from("organization_invitations").select("status").eq("id", b.inviteId).single();
    expect(invite?.status).toBe("pending");
    const { data: stored } = await db.storage.from("ipa-files").info(b.upload.storage_path);
    expect(stored?.size).toBe(b.upload.file_size);
  });

  test("invitations only work for the invited address", async () => {
    expect((await a.owner.browser.call("POST", `/invitations/${b.inviteId}/accept`)).status).toBe(404);
  });

  test("pages of another organization and the admin area answer 404", async () => {
    for (const path of ["", "/apps", `/apps/${b.appId}`, "/uploads", "/distribution", `/distribution/${b.releaseId}`, "/integrations", "/team", "/activity", "/billing", "/settings"]) {
      const response = await a.owner.browser.fetch(`/org/${b.orgId}${path}`);
      const html = await response.text();
      expect([path, response.status === 404 || html.includes("NEXT_HTTP_ERROR_FALLBACK;404")]).toEqual([path, true]);
      expect(html).not.toContain("Demo.ipa");
    }
    const own = await (await a.owner.browser.fetch(`/org/${a.orgId}/apps/${b.appId}`)).text();
    expect(own).toContain("NEXT_HTTP_ERROR_FALLBACK;404");
  });
});

describe("database, with a user's own token", () => {
  const TENANT_TABLES = [
    "organization_members", "organization_invitations", "organization_documents", "applications", "app_versions", "distribution_records",
    "distribution_events", "ipa_uploads", "processing_jobs", "apple_integrations", "subscriptions", "payments", "audit_logs",
  ] as const;

  test("reads return only the caller's organization, and each table does return those rows", async () => {
    const client = await directDb(a.owner);
    for (const table of TENANT_TABLES) {
      const { data, error } = await client.from(table).select("organization_id");
      expect([table, error]).toEqual([table, null]);
      expect([table, [...new Set(data!.map((r) => r.organization_id))]]).toEqual([table, [a.orgId]]);
    }
    expect((await client.from("organizations").select("id")).data).toEqual([{ id: a.orgId }]);
    expect((await client.from("profiles").select("id")).data).toEqual([{ id: a.owner.id }]);
    const { data: notes } = await client.from("notifications").select("user_id");
    expect(new Set(notes!.map((n) => n.user_id))).toEqual(new Set([a.owner.id]));
  });

  test("credentials, webhook payloads and rate limits are unreadable", async () => {
    const client = await directDb(a.owner);
    for (const table of ["apple_integration_credentials", "webhook_events", "rate_limits"] as const) {
      expect([table, (await client.from(table).select("*")).error?.code]).toEqual([table, "42501"]);
    }
  });

  test("nothing is writable, even in the caller's own organization", async () => {
    const client = await directDb(a.owner);
    const denied = { code: "42501" };
    expect((await client.from("profiles").update({ platform_role: "super_admin" }).eq("id", a.owner.id)).error).toMatchObject(denied);
    expect((await client.from("organization_members").insert({ organization_id: b.orgId, user_id: a.owner.id, role: "owner" })).error).toMatchObject(denied);
    expect((await client.from("distribution_records").update({ status: "available" }).eq("id", a.releaseId)).error).toMatchObject(denied);
    expect((await client.from("subscriptions").update({ status: "active" }).eq("organization_id", a.orgId)).error).toMatchObject(denied);
    expect((await client.from("audit_logs").delete().eq("organization_id", a.orgId)).error).toMatchObject(denied);
  });

  test("server functions cannot be called", async () => {
    for (const client of [await directDb(a.owner), publicDb()]) {
      expect((await client.rpc("admin_overview")).error).not.toBeNull();
      expect((await client.rpc("set_distribution_status", { p_record: a.releaseId, p_status: "available", p_source: "apple" })).error).not.toBeNull();
      expect((await client.rpc("delete_application", { p_org: b.orgId, p_application: b.appId, p_actor: b.owner.id } as never)).error).not.toBeNull();
    }
  });

  test("private files are unreachable without a signed address", async () => {
    for (const client of [await directDb(b.owner), await directDb(a.owner), publicDb()]) {
      const bucket = client.storage.from("ipa-files");
      expect((await bucket.download(b.upload.storage_path)).error).not.toBeNull();
      expect((await bucket.createSignedUrl(b.upload.storage_path, 60)).error).not.toBeNull();
      expect((await bucket.list(b.orgId)).data ?? []).toEqual([]);
      expect((await bucket.upload(`${b.orgId}/x.ipa`, Buffer.from("x"), { contentType: "application/octet-stream" })).error).not.toBeNull();
      expect((await client.storage.from("org-documents").list(b.orgId)).data ?? []).toEqual([]);
    }
  });

  test("anonymous clients see only plans", async () => {
    const client = publicDb();
    for (const table of [...TENANT_TABLES, "profiles", "organizations", "notifications"] as const) expect([table, (await client.from(table).select("*")).error?.code]).toEqual([table, "42501"]);
    expect((await client.from("plans").select("code")).data?.length).toBeGreaterThan(0);
  });
});

describe("members without permissions", () => {
  let viewer: User & { memberId: string };
  beforeAll(async () => { viewer = await addMember(a.orgId); });

  test("can look, but every protected action is refused by the server", async () => {
    expect((await viewer.browser.call("GET", `/orgs/${a.orgId}/uploads`)).status).toBe(200);
    const actions: [string, string, unknown?][] = [
      ["PATCH", "", { name: "Mine" }], ["POST", "/verification"], ["GET", `/documents/${a.documentId}`], ["DELETE", `/documents/${a.documentId}`],
      ["POST", "/invitations", { email: "x@example.test", role: "member" }], ["PATCH", `/members/${viewer.memberId}`, { role: "owner" }], ["DELETE", `/members/${a.memberId}`],
      ["POST", "/uploads", { file_name: "a.ipa", file_size: 10 }], ["DELETE", `/apps/${a.appId}`], ["GET", `/versions/${a.versionId}`], ["DELETE", `/versions/${a.versionId}`],
      ["POST", "/distribution", { method: "app_store", application_id: a.appId }], ["DELETE", `/distribution/${a.releaseId}`], ["POST", `/distribution/${a.releaseId}/deliver`],
      ["DELETE", "/integrations/apple"], ["POST", "/billing/checkout", { plan_id: a.planId }], ["POST", "/billing/cancel"],
    ];
    for (const [method, path, body] of actions) {
      const result = await viewer.browser.call(method, `/orgs/${a.orgId}${path}`, body);
      expect([method, path, result.status]).toEqual([method, path, 403]);
    }
  });

  test("cannot read payments, audit logs, documents or invitations from the database", async () => {
    const client = await directDb(viewer);
    for (const table of ["payments", "audit_logs", "organization_documents", "organization_invitations"] as const) expect([table, (await client.from(table).select("id")).data]).toEqual([table, []]);
  });

  test("removal takes effect immediately, in the API and the database", async () => {
    const client = await directDb(viewer);
    expect((await client.from("applications").select("id")).data).toHaveLength(1);
    expect((await a.owner.browser.call("DELETE", `/orgs/${a.orgId}/members/${viewer.memberId}`)).status).toBe(200);
    expect((await client.from("applications").select("id")).data).toEqual([]);
    expect((await viewer.browser.call("GET", `/orgs/${a.orgId}/uploads`)).status).toBe(404);
  });
});
