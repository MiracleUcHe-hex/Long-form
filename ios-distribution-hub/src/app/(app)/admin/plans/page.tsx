import { paystackConfigured } from "@/integrations/paystack/client";
import { PlanButton } from "@/components/app/admin-forms";
import { PageHeader } from "@/components/app/page";
import { StatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Alert } from "@/components/ui/feedback";
import { Table, Td, Th } from "@/components/ui/table";
import { must } from "@/lib/errors";
import { requireAdmin } from "@/lib/session";
import { serviceDb } from "@/lib/supabase/service";
import { formatBytes, formatMoney } from "@/lib/utils";

export default async function AdminPlans() {
  await requireAdmin();
  const plans = must(await serviceDb().from("plans").select("*").order("sort_order"));
  return (
    <>
      <PageHeader title="Plans" description="Shown on the pricing page and used for every limit." action={<PlanButton />} />
      <div className="space-y-6">
        {!paystackConfigured() && <Alert tone="warn" title="Paystack is not configured">Set PAYSTACK_SECRET_KEY on the server to accept payments. Until then paid plans can only be assigned by an administrator.</Alert>}
        <Card>
          <Table>
            <thead><tr><Th>Plan</Th><Th>Price</Th><Th>Limits</Th><Th>Paystack</Th><Th>Status</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>{plans.map((p) => (
              <tr key={p.id}><Td className="font-medium">{p.name}<span className="block font-mono text-xs font-normal text-muted">{p.code}</span></Td><Td className="whitespace-nowrap tabular-nums">{formatMoney(p.price_minor, p.currency)}{p.price_minor > 0 && ` / ${p.billing_interval === "monthly" ? "month" : "year"}`}</Td><Td className="min-w-44 text-muted">{p.max_applications} {p.max_applications === 1 ? "app" : "apps"}, {p.max_members} {p.max_members === 1 ? "member" : "members"}, {formatBytes(p.max_storage_bytes)}, {formatBytes(p.max_upload_bytes)} per build</Td><Td className="font-mono text-xs text-muted">{p.price_minor === 0 ? "Not needed" : (p.paystack_plan_code ?? "Missing")}</Td><Td><StatusBadge label={p.is_active ? "Offered" : "Hidden"} tone={p.is_active ? "ok" : "neutral"} /></Td><Td className="text-right"><PlanButton plan={p} /></Td></tr>
            ))}</tbody>
          </Table>
        </Card>
      </div>
    </>
  );
}
