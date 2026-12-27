import { randomUUID } from "node:crypto";
import { beforeAll, expect, test } from "vitest";
import { Browser, createOrg, createUser, db, directDb, PASSWORD, uploadBuild, type User } from "../helpers/client";

let admin: User, owner: User, orgId: string;
beforeAll(async () => {
  [admin, owner] = await Promise.all([createUser({ admin: true }), createUser()]);
  orgId = await createOrg(owner);
});
const lastAudit = async (target: string) => (await db.from("audit_logs").select("action, actor_id, is_admin_action, metadata").eq("target_id", target).eq("is_admin_action", true).order("created_at", { ascending: false }).limit(1).single()).data;
const planBody = (code: string) => ({ code, name: "Trial", description: "", price_minor: 0, currency: "NGN", billing_interval: "monthly", paystack_plan_code: null, max_applications: 1, max_members: 1, max_storage_bytes: 1000, max_upload_bytes: 1000, features: ["One"], is_active: false, sort_order: 99 });

test("admin endpoints and pages refuse everyone else", async () => {
  const id = randomUUID();
  const endpoints: [string, string, unknown?][] = [
    ["POST", `/admin/users/${admin.id}/suspension`, { suspend: true, reason: "x" }], ["POST", `/admin/orgs/${orgId}/suspension`, { suspend: true, reason: "x" }],
    ["POST", `/admin/orgs/${orgId}/verification`, { approve: true }], ["POST", `/admin/orgs/${orgId}/subscription`, { plan_id: id }], ["DELETE", `/admin/orgs/${orgId}/subscription`],
    ["GET", `/admin/documents/${id}`], ["POST", `/admin/jobs/${id}/retry`], ["POST", "/admin/plans", planBody("evil")], ["PUT", `/admin/plans/${id}`, planBody("evil")],
  ];
  for (const [method, path, body] of endpoints) {
    expect([path, (await owner.browser.call(method, path, body)).status]).toEqual([path, 404]);
    expect([path, (await new Browser().call(method, path, body)).status]).toEqual([path, 401]);
  }
  for (const path of ["", "/organizations", `/organizations/${orgId}`, "/users", "/applications", "/jobs", "/billing", "/plans", "/audit"]) {
    const denied = await (await owner.browser.fetch(`/admin${path}`)).text();
    expect([path, denied.includes("NEXT_HTTP_ERROR_FALLBACK;404")]).toEqual([path, true]);
    const allowed = await admin.browser.fetch(`/admin${path}`);
    const html = await allowed.text();
    expect([path, allowed.status, html.includes("<h1")]).toEqual([path, 200, true]);
  }
  // The database functions check the actor again, independently of the API.
  const { error } = await db.rpc("admin_set_org_suspension", { p_admin: owner.id, p_org: orgId, p_suspend: true, p_reason: "x", p_ip: "" });
  expect(error?.hint).toBe("FORBIDDEN");
});

test("suspending a user ends access everywhere at once and is recorded", async () => {
  const user = await createUser();
  const org = await createOrg(user);
  const client = await directDb(user);
  expect((await admin.browser.call("POST", `/admin/users/${user.id}/suspension`, { suspend: true })).status).toBe(422); // a reason is required
  expect((await admin.browser.call("POST", `/admin/users/${user.id}/suspension`, { suspend: true, reason: "Abuse report" })).status).toBe(200);
  expect((await user.browser.call("GET", `/orgs/${org}/uploads`)).status).toBe(401);
  expect((await client.from("organizations").select("id")).data).toEqual([]);
  expect((await new Browser().call("POST", "/auth/login", { email: user.email, password: PASSWORD })).status).not.toBe(200);
  expect(await lastAudit(user.id)).toMatchObject({ actor_id: admin.id, metadata: { reason: "Abuse report" } });
  expect((await admin.browser.call("POST", `/admin/users/${user.id}/suspension`, { suspend: false })).status).toBe(200);
  expect((await new Browser().call("POST", "/auth/login", { email: user.email, password: PASSWORD })).status).toBe(200);
});

test("a suspended organization can be read but not changed", async () => {
  const org = await createOrg(owner);
  await admin.browser.call("POST", `/admin/orgs/${org}/suspension`, { suspend: true, reason: "Unpaid" });
  expect((await owner.browser.fetch(`/org/${org}`)).status).toBe(200);
  expect((await owner.browser.call("POST", `/orgs/${org}/uploads`, { file_name: "a.ipa", file_size: 10 })).status).toBe(403);
  expect(await lastAudit(org)).toMatchObject({ actor_id: admin.id });
  await admin.browser.call("POST", `/admin/orgs/${org}/suspension`, { suspend: false });
  expect((await owner.browser.call("POST", `/orgs/${org}/uploads`, { file_name: "a.ipa", file_size: 10 })).status).toBe(200);
});

test("verification: request, decline with a note, request again, approve", async () => {
  const verify = `/orgs/${orgId}/verification`;
  expect((await owner.browser.call("POST", verify)).status).toBeGreaterThanOrEqual(400); // details missing
  await owner.browser.call("PATCH", `/orgs/${orgId}`, { name: "Acme", legal_name: "Acme Ltd", country: "NG", registration_number: "RC1234" });
  const upload = (content: string, name: string) => {
    const form = new FormData();
    form.set("file", new File([content], name, { type: "application/pdf" }));
    return owner.browser.fetch(`/api/orgs/${orgId}/documents`, { method: "POST", body: form });
  };
  expect((await upload("<script>alert(1)</script>", "fake.pdf")).status).toBe(422); // content, not name, decides
  expect((await upload("%PDF-1.7\n%%EOF", "real.pdf")).status).toBe(200);
  expect((await owner.browser.call("POST", verify)).status).toBe(200);
  const { data: doc } = await db.from("organization_documents").select("id").eq("organization_id", orgId).single();
  expect((await admin.browser.fetch(`/api/admin/documents/${doc!.id}`)).status).toBe(307);
  await admin.browser.call("POST", `/admin/orgs/${orgId}/verification`, { approve: false, note: "Name differs" });
  const status = async () => (await db.from("organizations").select("verification_status, verification_note").eq("id", orgId).single()).data;
  expect(await status()).toEqual({ verification_status: "rejected", verification_note: "Name differs" });
  await owner.browser.call("POST", verify);
  expect((await admin.browser.call("POST", `/admin/orgs/${orgId}/verification`, { approve: true })).status).toBe(200);
  expect((await status())?.verification_status).toBe("verified");
  expect((await admin.browser.call("POST", `/admin/orgs/${orgId}/verification`, { approve: true })).status).toBe(409);
});

test("plans and assigned subscriptions", async () => {
  const code = `t-${randomUUID().slice(0, 8)}`;
  const created = await admin.browser.call("POST", "/admin/plans", planBody(code));
  expect(created.status).toBe(200);
  const { data: plan } = await db.from("plans").select("*").eq("code", code).single();
  expect((await admin.browser.call("PUT", `/admin/plans/${plan!.id}`, { ...planBody(code), name: "Renamed" })).status).toBe(200);
  expect(await lastAudit(plan!.id)).toMatchObject({ actor_id: admin.id });
  const { data: team } = await db.from("plans").select("id").eq("code", "team").single();
  const until = new Date(Date.now() + 90 * 86_400_000).toISOString().slice(0, 10);
  expect((await admin.browser.call("POST", `/admin/orgs/${orgId}/subscription`, { plan_id: team!.id, until })).status).toBe(200);
  expect((await db.rpc("effective_plan", { p_org: orgId })).data?.[0].code).toBe("team");
  await db.from("plans").delete().eq("id", plan!.id);
});

test("failed jobs can be retried", async () => {
  const user = await createUser();
  const org = await createOrg(user);
  const upload = await uploadBuild(user, org);
  // As if the worker had crashed on every attempt: failed, file still stored.
  const { data: job } = await db.from("processing_jobs").insert({ organization_id: org, type: "ipa_validation", status: "failed", attempts: 3, ipa_upload_id: upload.id }).select("id").single();
  expect((await admin.browser.call("POST", `/admin/jobs/${job!.id}/retry`)).status).toBe(200);
  expect(await lastAudit(job!.id)).toMatchObject({ actor_id: admin.id });
  expect((await admin.browser.call("POST", `/admin/jobs/${randomUUID()}/retry`)).status).toBeGreaterThanOrEqual(400);
});

test("the audit log cannot be edited or deleted, even by the service role", async () => {
  await admin.browser.call("POST", `/admin/orgs/${orgId}/suspension`, { suspend: false });
  const { data: row } = await db.from("audit_logs").select("id").eq("actor_id", admin.id).limit(1).single();
  expect((await db.from("audit_logs").update({ action: "nothing" }).eq("id", row!.id)).error).not.toBeNull();
  expect((await db.from("audit_logs").delete().eq("id", row!.id)).error).not.toBeNull();
});
