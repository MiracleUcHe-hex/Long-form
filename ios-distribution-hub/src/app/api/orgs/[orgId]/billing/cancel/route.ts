import { disableSubscription } from "@/integrations/paystack/service";
import { route } from "@/lib/api";
import { ApiError, check, must } from "@/lib/errors";

/** Stops renewal. The plan stays usable until the end of the period already paid for. */
export const POST = route({ access: "org", permission: "billing.manage" }, async ({ db, org, profile }) => {
  const sub = must(await db.from("subscriptions").select("*, plans!inner(price_minor)").eq("organization_id", org.id).single());
  if (sub.plans.price_minor === 0 || !["active", "past_due"].includes(sub.status)) {
    throw new ApiError(409, "INVALID_STATE", "There is no renewing subscription to cancel.");
  }
  if (!sub.paystack_subscription_code) {
    throw new ApiError(409, "NOT_LINKED", "Paystack is still setting up this subscription. Try again in a few minutes.");
  }
  await disableSubscription(sub.paystack_subscription_code);
  const { error } = await db.rpc("set_subscription_status", {
    p_org: org.id, p_status: "non_renewing", p_actor: profile.id, p_message: "Your subscription will end after the current billing period.",
  });
  check({ error });
});
