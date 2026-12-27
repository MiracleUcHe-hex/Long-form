import { disableSubscription } from "@/integrations/paystack/service";
import { route } from "@/lib/api";
import { ApiError, check } from "@/lib/errors";
import { adminSubscriptionSchema } from "@/lib/schemas";

/** Assigns a plan without charging (complimentary access or a correction). */
export const POST = route({ access: "admin", body: adminSubscriptionSchema }, async ({ body, db, profile, params, ip }) => {
  const { error } = await db.rpc("admin_set_subscription", {
    p_admin: profile.id, p_org: params.orgId, p_plan: body.plan_id, p_until: (body.until ? `${body.until}T23:59:59Z` : null) as string, p_ip: ip,
  });
  check({ error });
});

/** Stops a Paystack subscription from renewing. */
export const DELETE = route({ access: "admin" }, async ({ db, profile, params, ip }) => {
  const { data: sub } = await db.from("subscriptions").select("id, paystack_subscription_code, status").eq("organization_id", params.orgId).maybeSingle();
  if (!sub?.paystack_subscription_code || !["active", "past_due"].includes(sub.status)) {
    throw new ApiError(409, "INVALID_STATE", "There is no renewing Paystack subscription.");
  }
  // Recorded first: if Paystack fails, the attempt is still on file and can be repeated.
  check(await db.rpc("write_audit", {
    p_org: params.orgId, p_actor: profile.id, p_action: "admin.subscription_cancelled", p_target_type: "subscription", p_target_id: sub.id, p_ip: ip, p_admin: true,
  }));
  await disableSubscription(sub.paystack_subscription_code);
  check(await db.rpc("set_subscription_status", { p_org: params.orgId, p_status: "non_renewing", p_actor: profile.id }));
});
