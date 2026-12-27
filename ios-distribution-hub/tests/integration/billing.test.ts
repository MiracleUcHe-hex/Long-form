import { randomUUID } from "node:crypto";
import { expect, inject, test } from "vitest";
import { createOrg, createUser, db, type User } from "../helpers/client";
import { sign } from "../helpers/fakes";

const plan = async (code: string) => (await db.from("plans").select("*").eq("code", code).single()).data!;
const subscription = async (orgId: string) => (await db.from("subscriptions").select("*, plans(code)").eq("organization_id", orgId).single()).data!;
const paystack = (body: object) => fetch(`${inject("paystackUrl")}/__control`, { method: "POST", body: JSON.stringify(body) }).then((r) => r.json());
const webhook = (event: object, signature?: string) => {
  const raw = JSON.stringify(event);
  return fetch(`${inject("appUrl")}/api/webhooks/paystack`, { method: "POST", body: raw, headers: { "content-type": "application/json", "x-paystack-signature": signature ?? sign(raw) } });
};
async function checkout(owner: User, orgId: string, code = "team") {
  const result = await owner.browser.call<{ url: string }>("POST", `/orgs/${orgId}/billing/checkout`, { plan_id: (await plan(code)).id });
  expect(result.status).toBe(200);
  return result.body.url.split("/").pop()!;
}
const verify = (owner: User, orgId: string, reference: string) => owner.browser.call<{ status: string }>("POST", `/orgs/${orgId}/billing/verify`, { reference });

test("returning from checkout does not activate a plan until Paystack confirms", async () => {
  const owner = await createUser();
  const orgId = await createOrg(owner);
  const reference = await checkout(owner, orgId);
  expect((await verify(owner, orgId, reference)).body.status).toBe("pending");
  expect((await subscription(orgId)).plans?.code).toBe("free");
  await paystack({ reference, status: "success" });
  expect((await verify(owner, orgId, reference)).body.status).toBe("success");
  const sub = await subscription(orgId);
  expect(sub).toMatchObject({ status: "active", plans: { code: "team" }, paystack_subscription_code: expect.stringMatching(/^SUB_/) });
  expect((await verify(owner, orgId, reference)).body.status).toBe("success"); // repeat is harmless
  expect((await subscription(orgId)).current_period_end).toBe(sub.current_period_end);
});

test("webhooks need a valid signature, are verified with Paystack and apply once", async () => {
  const owner = await createUser();
  const orgId = await createOrg(owner);
  const reference = await checkout(owner, orgId);
  const event = { event: "charge.success", data: { id: randomUUID(), reference } };
  expect((await webhook(event, "0".repeat(128))).status).toBe(401);
  expect((await webhook(event, "")).status).toBe(401);
  // Correctly signed, but Paystack itself does not confirm the payment.
  expect((await webhook(event)).status).toBe(200);
  expect((await subscription(orgId)).plans?.code).toBe("free");

  await paystack({ reference, status: "success" });
  const paid = { event: "charge.success", data: { id: randomUUID(), reference } };
  await Promise.all([webhook(paid), webhook(paid), verify(owner, orgId, reference)]);
  expect((await webhook(paid)).status).toBe(200);
  expect((await subscription(orgId)).plans?.code).toBe("team");
  const { data: logs } = await db.from("audit_logs").select("id").eq("organization_id", orgId).eq("action", "subscription.activated");
  expect(logs).toHaveLength(1);
});

test("paying the wrong amount or currency activates nothing", async () => {
  const owner = await createUser();
  for (const wrong of [{ amount: 100 }, { currency: "GHS" }]) {
    const orgId = await createOrg(owner);
    const reference = await checkout(owner, orgId);
    await paystack({ reference, status: "success", ...wrong });
    expect((await verify(owner, orgId, reference)).body.status).toBe("failed");
    expect((await subscription(orgId)).plans?.code).toBe("free");
    const { data } = await db.from("payments").select("status, failure_reason").eq("reference", reference).single();
    expect(data).toMatchObject({ status: "failed", failure_reason: expect.stringContaining("mismatch") });
  }
});

test("a payment reference cannot be used by another organization", async () => {
  const [one, two] = await Promise.all([createUser(), createUser()]);
  const [orgOne, orgTwo] = [await createOrg(one), await createOrg(two)];
  const reference = await checkout(one, orgOne);
  await paystack({ reference, status: "success" });
  expect((await verify(two, orgTwo, reference)).status).toBe(404);
  expect((await subscription(orgTwo)).plans?.code).toBe("free");
});

test("renewal, failed renewal, plan change, cancellation and expiry", async () => {
  const owner = await createUser();
  const orgId = await createOrg(owner);
  let reference = await checkout(owner, orgId);
  await paystack({ reference, status: "success" });
  await verify(owner, orgId, reference);
  const code = (await subscription(orgId)).paystack_subscription_code!;

  const renewal = { event: "invoice.update", data: { id: randomUUID(), paid: true, paid_at: new Date().toISOString(), subscription: { subscription_code: code, next_payment_date: "2099-01-01T00:00:00.000Z" }, transaction: { reference: `renew_${code}_${randomUUID()}`, amount: 2_500_000, currency: "NGN", status: "success" } } };
  await webhook(renewal);
  await webhook({ ...renewal, data: { ...renewal.data, id: randomUUID() } }); // same transaction, different delivery
  expect(new Date((await subscription(orgId)).current_period_end!).getUTCFullYear()).toBe(2099);
  expect((await db.from("payments").select("id").eq("organization_id", orgId).eq("status", "success")).data).toHaveLength(2);

  await webhook({ event: "invoice.payment_failed", data: { id: randomUUID(), subscription: { subscription_code: code } } });
  expect((await subscription(orgId)).status).toBe("past_due");

  reference = await checkout(owner, orgId, "business");
  await paystack({ reference, status: "success" });
  await verify(owner, orgId, reference);
  const upgraded = await subscription(orgId);
  expect(upgraded).toMatchObject({ status: "active", plans: { code: "business" } });
  expect(upgraded.paystack_subscription_code).not.toBe(code);
  // The replaced subscription ending later must not touch the new one.
  await webhook({ event: "subscription.disable", data: { id: randomUUID(), subscription_code: code } });
  expect((await subscription(orgId)).status).toBe("active");

  expect((await owner.browser.call("POST", `/orgs/${orgId}/billing/cancel`)).status).toBe(200);
  expect(await subscription(orgId)).toMatchObject({ status: "non_renewing", plans: { code: "business" } });
  const effective = async () => (await db.rpc("effective_plan", { p_org: orgId })).data?.[0].code;
  expect(await effective()).toBe("business");
  await db.from("subscriptions").update({ current_period_end: new Date(Date.now() - 30 * 86_400_000).toISOString() }).eq("organization_id", orgId);
  expect(await effective()).toBe("free");
});
