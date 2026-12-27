import { must } from "@/lib/errors";
import type { Db } from "@/lib/supabase/service";
import { paystack, type PaystackTransaction } from "./client";

/** Asks Paystack about a transaction and applies it. Safe to call repeatedly. */
export async function settlePayment(db: Db, reference: string): Promise<"success" | "pending" | "failed"> {
  const tx = await paystack.verify(reference);
  if (tx.status === "success") return applyTransaction(db, tx);
  if (tx.status === "failed" || tx.status === "abandoned" || tx.status === "reversed") {
    // "abandoned" only means unfinished so far: the customer may still complete it.
    if (tx.status === "abandoned") return "pending";
    must(await db.from("payments")
      .update({ status: "failed", failure_reason: tx.gateway_response ?? tx.status })
      .eq("reference", reference).eq("status", "pending").select("id"));
    return "failed";
  }
  return "pending";
}

async function applyTransaction(db: Db, tx: PaystackTransaction): Promise<"success" | "failed"> {
  const result = must(await db.rpc("apply_successful_payment", {
    p_reference: tx.reference, p_amount: tx.amount, p_currency: tx.currency, p_transaction_id: String(tx.id),
    p_channel: tx.channel ?? "", p_paid_at: tx.paid_at ?? new Date().toISOString(), p_customer_code: tx.customer.customer_code,
  })) as { applied: boolean; reason?: string; previous_subscription_code?: string | null };
  if (result.applied) {
    if (result.previous_subscription_code) await disableSubscription(result.previous_subscription_code);
    // subscription.create may have arrived before this payment was applied, so look it up as well.
    for (const sub of await paystack.subscriptions(tx.customer.id)) {
      if (sub.status === "active" && sub.plan?.plan_code) {
        must(await db.rpc("link_paystack_subscription", {
          p_customer: tx.customer.customer_code, p_plan_code: sub.plan.plan_code,
          p_subscription: sub.subscription_code, p_next: (sub.next_payment_date ?? undefined) as string,
        }));
      }
    }
  }
  return result.applied || result.reason === "already_applied" ? "success" : "failed";
}

export async function disableSubscription(code: string) {
  const sub = await paystack.subscription(code);
  if (sub.status === "active" || sub.status === "attention") await paystack.disable(code, sub.email_token);
}

interface WebhookEvent {
  event: string;
  // Shapes differ per event; every field is treated as optional and checked before use.
  data: {
    reference?: string;
    subscription_code?: string;
    next_payment_date?: string;
    paid?: boolean | number;
    paid_at?: string;
    amount?: number;
    customer?: { customer_code?: string };
    plan?: { plan_code?: string };
    subscription?: { subscription_code?: string; next_payment_date?: string };
    transaction?: { reference?: string; amount?: number; currency?: string; status?: string };
  };
}

/** Applies a webhook whose signature has already been verified. */
export async function handleWebhook(db: Db, { event, data }: WebhookEvent): Promise<void> {
  const code = data.subscription_code ?? data.subscription?.subscription_code;
  switch (event) {
    case "charge.success": {
      const { data: known } = await db.from("payments").select("id").eq("reference", data.reference ?? "").maybeSingle();
      if (known) await settlePayment(db, data.reference!); // renewals are recorded from invoice.update
      return;
    }
    case "subscription.create": {
      if (!code || !data.customer?.customer_code || !data.plan?.plan_code) return;
      must(await db.rpc("link_paystack_subscription", {
        p_customer: data.customer.customer_code, p_plan_code: data.plan.plan_code, p_subscription: code,
        p_next: data.next_payment_date as string,
      }));
      return;
    }
    case "invoice.update": {
      const tx = data.transaction;
      if (!code || !data.paid || !tx?.reference || tx.status !== "success") return;
      must(await db.rpc("record_renewal", {
        p_subscription: code, p_reference: tx.reference, p_amount: tx.amount ?? data.amount ?? 0, p_currency: tx.currency ?? "NGN",
        p_paid_at: data.paid_at ?? new Date().toISOString(), p_next: data.subscription?.next_payment_date as string,
      }));
      return;
    }
    case "invoice.payment_failed":
      return changeStatus(db, code, "past_due", "A renewal payment failed. Update your card to keep your plan.");
    case "subscription.not_renew":
      return changeStatus(db, code, "non_renewing", "Your subscription will end after the current billing period.");
    case "subscription.disable":
      return changeStatus(db, code, "cancelled", "Your subscription has ended and will not renew.");
  }
}

async function changeStatus(db: Db, code: string | undefined, status: "past_due" | "non_renewing" | "cancelled", message: string) {
  if (!code) return;
  const { data } = await db.from("subscriptions").select("organization_id").eq("paystack_subscription_code", code).maybeSingle();
  if (data) {
    const { error } = await db.rpc("set_subscription_status", { p_org: data.organization_id, p_status: status, p_message: message });
    if (error) throw new Error(error.message);
  }
}
