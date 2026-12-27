"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { api } from "@/lib/client-api";

export function CheckoutButton({ orgId, planId, children }: { orgId: string; planId: string; children: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button variant="outline" disabled={busy} onClick={async () => {
      setBusy(true);
      try {
        const { url } = await api<{ url: string }>(`/api/orgs/${orgId}/billing/checkout`, "POST", { plan_id: planId });
        window.location.assign(url);
      } catch (error) {
        toast.error((error as Error).message);
        setBusy(false);
      }
    }}>{busy ? "Opening Paystack…" : children}</Button>
  );
}

/** Shown after returning from Paystack. Asks our server, which asks Paystack. */
export function PaymentReturn({ orgId, reference }: { orgId: string; reference: string }) {
  const router = useRouter();
  const started = useRef(false);
  const [status, setStatus] = useState<"checking" | "success" | "pending" | "failed" | "error">("checking");
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    api<{ status: "success" | "pending" | "failed" }>(`/api/orgs/${orgId}/billing/verify`, "POST", { reference })
      .then((result) => { setStatus(result.status); router.refresh(); }, () => setStatus("error"));
  }, [orgId, reference, router]);
  switch (status) {
    case "checking": return <Alert title="Confirming your payment">We are checking with Paystack.</Alert>;
    case "success": return <Alert title="Payment confirmed">Your new plan is active.</Alert>;
    case "pending": return <Alert tone="warn" title="Payment not finished">Paystack has not received this payment yet. If you completed it, your plan updates as soon as Paystack confirms.</Alert>;
    case "failed": return <Alert tone="bad" title="Payment failed">You were not moved to a new plan. Try again or use another payment method.</Alert>;
    case "error": return <Alert tone="warn" title="We could not check the payment">Refresh this page in a moment. A completed payment is applied automatically.</Alert>;
  }
}
