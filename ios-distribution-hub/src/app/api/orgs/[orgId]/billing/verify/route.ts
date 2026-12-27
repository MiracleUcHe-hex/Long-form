import { settlePayment } from "@/integrations/paystack/service";
import { route } from "@/lib/api";
import { notFound } from "@/lib/errors";
import { verifyPaymentSchema } from "@/lib/schemas";

/** Called after returning from checkout. The browser only supplies a reference; Paystack supplies the truth. */
export const POST = route(
  { access: "org", permission: "billing.manage", body: verifyPaymentSchema, limit: { name: "verify", max: 60, windowSeconds: 3600 } },
  async ({ body, db, org }) => {
    const { data } = await db.from("payments").select("id").eq("reference", body.reference).eq("organization_id", org.id).maybeSingle();
    if (!data) throw notFound("Payment");
    return { status: await settlePayment(db, body.reference) };
  },
);
