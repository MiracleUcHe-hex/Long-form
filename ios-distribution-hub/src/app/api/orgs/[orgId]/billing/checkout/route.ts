import { randomUUID } from "node:crypto";
import { paystack, paystackConfigured } from "@/integrations/paystack/client";
import { route } from "@/lib/api";
import { env } from "@/lib/env";
import { ApiError, must, notFound } from "@/lib/errors";
import { checkoutSchema } from "@/lib/schemas";

export const POST = route(
  { access: "org", permission: "billing.manage", body: checkoutSchema, limit: { name: "checkout", max: 20, windowSeconds: 3600 } },
  async ({ body, db, org, profile }) => {
    const { data: plan } = await db.from("plans").select("*").eq("id", body.plan_id).eq("is_active", true).maybeSingle();
    if (!plan || plan.price_minor === 0) throw notFound("Plan");
    if (!paystackConfigured() || !plan.paystack_plan_code) {
      throw new ApiError(503, "BILLING_UNAVAILABLE", "Online payment is not available for this plan yet.");
    }
    const { data: current } = await db.from("subscriptions").select("plan_id, status").eq("organization_id", org.id).single();
    if (current?.plan_id === plan.id && current.status === "active") throw new ApiError(409, "CURRENT_PLAN", "You are already on this plan.");

    const reference = `idh_${randomUUID()}`;
    must(await db.from("payments").insert({
      organization_id: org.id, plan_id: plan.id, reference, amount_minor: plan.price_minor, currency: plan.currency, initiated_by: profile.id,
    }).select("id"));
    const { authorization_url } = await paystack.initialize({
      email: org.contact_email ?? profile.email, amount: plan.price_minor, currency: plan.currency, plan: plan.paystack_plan_code, reference,
      callback_url: `${env().APP_URL}/org/${org.id}/billing`, metadata: { organization_id: org.id, plan: plan.code },
    });
    return { url: authorization_url };
  },
);
