import { paystackConfigured } from "@/integrations/paystack/client";
import { ConfirmButton } from "@/components/app/action-button";
import { CheckoutButton, PaymentReturn } from "@/components/app/billing-actions";
import { Facts, PageHeader } from "@/components/app/page";
import { StatusBadge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Alert, EmptyState } from "@/components/ui/feedback";
import { Table, Td, Th } from "@/components/ui/table";
import { must } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { orgPlan } from "@/lib/queries";
import { requireOrg } from "@/lib/session";
import { PAYMENT, SUBSCRIPTION } from "@/lib/status";
import { formatBytes, formatDate, formatMoney } from "@/lib/utils";

export default async function Billing({ params, searchParams }: PageProps<"/org/[orgId]/billing">) {
  const { orgId } = await params;
  const { reference } = await searchParams;
  const { db, member } = await requireOrg(orgId);
  if (!can(member, "billing.manage")) return <Alert>Ask an owner for the “Manage billing” permission to see this page.</Alert>;
  const [subResult, plansResult, paymentsResult, { plan: active }] = await Promise.all([
    db.from("subscriptions").select("*, plans(name, price_minor, currency, billing_interval)").eq("organization_id", orgId).single(),
    db.from("plans").select("*").eq("is_active", true).order("sort_order"),
    db.from("payments").select("*, plans(name)").eq("organization_id", orgId).order("created_at", { ascending: false }).limit(50),
    orgPlan(orgId),
  ]);
  const sub = must(subResult);
  const payments = must(paymentsResult);
  const paid = active.price_minor > 0;
  const ending = sub.status === "non_renewing" || sub.status === "cancelled";
  const configured = paystackConfigured();
  return (
    <>
      <PageHeader title="Billing" />
      <div className="space-y-6">
        {typeof reference === "string" && <PaymentReturn orgId={orgId} reference={reference} />}
        {sub.status === "past_due" && <Alert tone="bad" title="Your last renewal failed">Paystack will try again. Update your card using the link in Paystack’s email to keep your plan.</Alert>}
        <Card>
          <CardHeader title={`${active.name} plan`} action={<StatusBadge {...(paid ? SUBSCRIPTION[sub.status] : SUBSCRIPTION.active)} />} />
          <CardBody className="space-y-5">
            <Facts items={[
              ["Price", paid ? `${formatMoney(active.price_minor, active.currency)} per ${active.billing_interval === "monthly" ? "month" : "year"}` : "Free"],
              [ending ? "Ends on" : "Renews on", paid ? formatDate(sub.current_period_end) : "Does not renew"],
              ["Applications", active.max_applications], ["Members", active.max_members],
              ["Storage", formatBytes(active.max_storage_bytes)], ["Largest build", formatBytes(active.max_upload_bytes)],
            ]} />
            {paid && (sub.status === "active" || sub.status === "past_due") && (
              <ConfirmButton variant="outline" action={`/api/orgs/${orgId}/billing/cancel`} title="Cancel your subscription?" description={`You keep the ${active.name} plan until ${formatDate(sub.current_period_end)}. After that you move to Free. Stored builds are kept.`} confirm="Cancel subscription" success="Subscription cancelled">Cancel subscription</ConfirmButton>
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Change plan" description={configured ? "You pay on Paystack’s secure page and return here." : "Online payment has not been set up on this platform yet."} />
          <Table>
            <thead><tr><Th>Plan</Th><Th>Price</Th><Th>Includes</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>{must(plansResult).map((p) => (
              <tr key={p.id}>
                <Td className="font-medium">{p.name}</Td>
                <Td className="whitespace-nowrap tabular-nums">{p.price_minor ? `${formatMoney(p.price_minor, p.currency)} / ${p.billing_interval === "monthly" ? "month" : "year"}` : "Free"}</Td>
                <Td className="min-w-52 text-muted">{p.max_applications} {p.max_applications === 1 ? "app" : "apps"}, {p.max_members} {p.max_members === 1 ? "member" : "members"}, {formatBytes(p.max_storage_bytes)}</Td>
                <Td className="text-right">{p.id === active.id ? <span className="text-muted">Current plan</span> : p.price_minor > 0 && (configured && p.paystack_plan_code ? <CheckoutButton orgId={orgId} planId={p.id}>{`Switch to ${p.name}`}</CheckoutButton> : <span className="text-muted">Not available yet</span>)}</Td>
              </tr>
            ))}</tbody>
          </Table>
        </Card>
        <Card>
          <CardHeader title="Payment history" />
          {payments.length === 0 ? <EmptyState title="No payments yet">Checkouts and renewals are listed here.</EmptyState> : (
            <Table>
              <thead><tr><Th>Date</Th><Th>Plan</Th><Th>Amount</Th><Th>Status</Th><Th>Reference</Th></tr></thead>
              <tbody>{payments.map((p) => (
                <tr key={p.id}><Td className="whitespace-nowrap">{formatDate(p.paid_at ?? p.created_at)}</Td><Td>{p.plans?.name ?? "Former plan"}</Td><Td className="whitespace-nowrap tabular-nums">{formatMoney(p.amount_minor, p.currency)}</Td><Td><StatusBadge {...PAYMENT[p.status]} />{p.failure_reason && <span className="mt-1 block text-xs text-muted">{p.failure_reason}</span>}</Td><Td className="font-mono text-xs text-muted">{p.reference}</Td></tr>
              ))}</tbody>
            </Table>
          )}
        </Card>
      </div>
    </>
  );
}
