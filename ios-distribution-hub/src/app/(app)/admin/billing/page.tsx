import Link from "next/link";
import { PageHeader, Pager, PAGE_SIZE, pageRange } from "@/components/app/page";
import { StatusBadge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { Table, Td, Th } from "@/components/ui/table";
import { must } from "@/lib/errors";
import { requireAdmin } from "@/lib/session";
import { PAYMENT, SUBSCRIPTION } from "@/lib/status";
import { serviceDb } from "@/lib/supabase/service";
import { formatDate, formatMoney } from "@/lib/utils";

export default async function AdminBilling({ searchParams }: PageProps<"/admin/billing">) {
  await requireAdmin();
  const { page, from, to } = pageRange((await searchParams).page);
  const db = serviceDb();
  const [subsResult, paymentsResult] = await Promise.all([
    db.from("subscriptions").select("*, plans!inner(name, price_minor), organizations!inner(id, name)").gt("plans.price_minor", 0).order("current_period_end", { ascending: false }).limit(100),
    db.from("payments").select("*, plans(name), organizations!inner(id, name)").order("created_at", { ascending: false }).range(from, to),
  ]);
  const subs = must(subsResult);
  const payments = must(paymentsResult);
  const org = (o: { id: string; name: string }) => <Link className="underline-offset-4 hover:underline" href={`/admin/organizations/${o.id}`}>{o.name}</Link>;
  return (
    <>
      <PageHeader title="Payments" description="Open an organization to change or stop its subscription." />
      <div className="space-y-6">
        <Card>
          <CardHeader title="Paid subscriptions" />
          {subs.length === 0 ? <EmptyState title="No paid subscriptions">Organizations on a paid plan are listed here.</EmptyState> : (
            <Table><thead><tr><Th>Organization</Th><Th>Plan</Th><Th>Status</Th><Th>Period ends</Th></tr></thead><tbody>{subs.map((s) => <tr key={s.id}><Td>{org(s.organizations)}</Td><Td>{s.plans.name}</Td><Td><StatusBadge {...SUBSCRIPTION[s.status]} /></Td><Td className="whitespace-nowrap text-muted">{formatDate(s.current_period_end)}</Td></tr>)}</tbody></Table>
          )}
        </Card>
        <Card>
          <CardHeader title="Payment history" />
          {payments.length === 0 ? <EmptyState title="No payments yet">Checkouts and renewals from Paystack appear here.</EmptyState> : (
            <Table><thead><tr><Th>Date</Th><Th>Organization</Th><Th>Plan</Th><Th>Amount</Th><Th>Status</Th><Th>Reference</Th></tr></thead><tbody>{payments.slice(0, PAGE_SIZE).map((p) => (
              <tr key={p.id}><Td className="whitespace-nowrap">{formatDate(p.paid_at ?? p.created_at)}</Td><Td>{org(p.organizations)}</Td><Td>{p.plans?.name}</Td><Td className="whitespace-nowrap tabular-nums">{formatMoney(p.amount_minor, p.currency)}</Td><Td><StatusBadge {...PAYMENT[p.status]} /></Td><Td className="font-mono text-xs text-muted">{p.reference}</Td></tr>
            ))}</tbody></Table>
          )}
        </Card>
        <Pager page={page} hasMore={payments.length > PAGE_SIZE} path="/admin/billing" />
      </div>
    </>
  );
}
