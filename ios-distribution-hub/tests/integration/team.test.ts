import { expect, test } from "vitest";
import { addMember, createOrg, createUser, db } from "../helpers/client";

test("invite, accept and notify", async () => {
  const [owner, guest] = await Promise.all([createUser(), createUser({ name: "Guest" })]);
  const orgId = await createOrg(owner, undefined, "team");
  const invite = await owner.browser.call<{ id: string }>("POST", `/orgs/${orgId}/invitations`, { email: guest.email.toUpperCase(), role: "member", permissions: ["apps.upload"] });
  expect(invite.status).toBe(200);
  expect((await owner.browser.call("POST", `/orgs/${orgId}/invitations`, { email: guest.email, role: "member" })).body.error?.code).toBe("ALREADY_INVITED");
  expect((await guest.browser.call("POST", `/invitations/${invite.body.id}/accept`)).status).toBe(200);
  expect((await guest.browser.call("POST", `/invitations/${invite.body.id}/accept`)).status).toBe(409);
  const { data: member } = await db.from("organization_members").select("role, permissions").eq("organization_id", orgId).eq("user_id", guest.id).single();
  expect(member).toEqual({ role: "member", permissions: ["apps.upload"] });
  const { data: notes } = await db.from("notifications").select("type").eq("user_id", owner.id);
  expect(notes).toContainEqual({ type: "member.joined" });
});

test("team managers cannot escalate their own or anyone's access", async () => {
  const owner = await createUser();
  const orgId = await createOrg(owner, undefined, "team");
  const manager = await addMember(orgId, ["members.manage", "apps.upload"]);
  const member = await addMember(orgId);
  const { data: ownerRow } = await db.from("organization_members").select("id").eq("organization_id", orgId).eq("role", "owner").single();
  const call = (method: string, path: string, body?: unknown) => manager.browser.call(method, `/orgs/${orgId}${path}`, body).then((r) => r.status);
  expect(await call("PATCH", `/members/${manager.memberId}`, { role: "owner" })).toBe(403);
  expect(await call("PATCH", `/members/${member.memberId}`, { role: "owner" })).toBe(403);
  expect(await call("PATCH", `/members/${member.memberId}`, { role: "member", permissions: ["billing.manage"] })).toBe(403);
  expect(await call("POST", "/invitations", { email: "x@example.test", role: "owner" })).toBe(403);
  expect(await call("DELETE", `/members/${ownerRow!.id}`)).toBe(403);
  expect(await call("PATCH", `/members/${member.memberId}`, { role: "member", permissions: ["apps.upload"] })).toBe(200);
});

test("the last owner stays, and plan member limits hold", async () => {
  const owner = await createUser();
  const orgId = await createOrg(owner);
  const { data: row } = await db.from("organization_members").select("id").eq("organization_id", orgId).single();
  expect((await owner.browser.call("DELETE", `/orgs/${orgId}/members/${row!.id}`)).status).toBe(409);
  expect((await owner.browser.call("PATCH", `/orgs/${orgId}/members/${row!.id}`, { role: "member" })).status).toBe(409);
  const { data: free } = await db.from("plans").select("max_members").eq("code", "free").single();
  let last = 0;
  for (let i = 0; i < free!.max_members; i++) last = (await owner.browser.call("POST", `/orgs/${orgId}/invitations`, { email: `x${i}@example.test`, role: "member" })).status;
  expect(last).toBe(402);
});

test("changing verified legal details requires a new review", async () => {
  const owner = await createUser();
  const orgId = await createOrg(owner, "Acme");
  await db.from("organizations").update({ verification_status: "verified", legal_name: "Acme Ltd", country: "NG" }).eq("id", orgId);
  const save = (legal_name: string, website: string) => owner.browser.call("PATCH", `/orgs/${orgId}`, { name: "Acme", legal_name, country: "NG", website });
  const status = async () => (await db.from("organizations").select("verification_status").eq("id", orgId).single()).data?.verification_status;
  expect((await save("Acme Ltd", "https://example.com")).status).toBe(200);
  expect(await status()).toBe("verified");
  await save("Someone Else Ltd", "https://example.com");
  expect(await status()).toBe("unverified");
  expect((await save("Acme Ltd", "javascript:alert(1)")).status).toBe(422);
});
