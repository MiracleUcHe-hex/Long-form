import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/app/action-button";
import { AssignPlanButton } from "@/components/app/admin-forms";
import { AuditTable } from "@/components/app/audit-table";
import { Facts, PageHeader } from "@/components/app/page";
import { StatusBadge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Alert, EmptyState } from "@/components/ui/feedback";
import { Table, Td, Th } from "@/components/ui/table";
import { must } from "@/lib/errors";
import { requireAdmin } from "@/lib/session";
import { INTEGRATION, SUBSCRIPTION, VERIFICATION } from "@/lib/status";
import { serviceDb } from "@/lib/supabase/service";
import { formatBytes, formatDate } from "@/lib/utils";

export default async function AdminOrganization({ params }: PageProps<"/admin/organizations/[orgId]">) {
  await requireAdmin();
  const { orgId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(orgId)) notFound();
  const db = serviceDb();
  const { data: org } = await db.from("organizations").select("*, subscriptions(*, plans(name)), organization_documents(*), apple_integrations(status, last_synced_at), applications(id, name, bundle_identifier, created_at), organization_members(id, role, profiles(id, full_name, email))").eq("id", orgId).maybeSingle();
  if (!org) notFound();
  const [plans, storage, logs] = await Promise.all([
    db.from("plans").select("id, name, price_minor").order("sort_order"),
    db.rpc("organization_storage_bytes", { p_org: orgId }),
    db.from("audit_logs").select("*, profiles(full_name, email), organizations(name)").eq("organization_id", orgId).order("created_at", { ascending: false }).limit(15),
  ]);
  const sub = org.subscriptions;
  const api = `/api/admin/orgs/${orgId}`;
  return (
    <>
      <PageHeader title={<span className="flex flex-wrap items-center gap-3">{org.name}{org.suspended_at && <StatusBadge label="Suspended" tone="bad" />}</span>} action={org.suspended_at
        ? <ConfirmButton variant="outline" destructive={false} action={`${api}/suspension`} body={{ suspend: false }} title="Reinstate this organization?" description="Its members can upload, download and release again." confirm="Reinstate" success="Organization reinstated">Reinstate</ConfirmButton>
        : <ConfirmButton variant="destructive" action={`${api}/suspension`} body={{ suspend: true }} title="Suspend this organization?" description="Members can still view records, but every change, upload and download is blocked. They see the reason." confirm="Suspend" success="Organization suspended" reason={{ name: "reason", label: "Reason" }}>Suspend</ConfirmButton>} />
      <div className="space-y-6">
        {org.suspended_at && <Alert tone="bad" title={`Suspended on ${formatDate(org.suspended_at)}`}>{org.suspension_reason}</Alert>}
        <Card>
          <CardHeader title="Verification" action={<StatusBadge {...VERIFICATION[org.verification_status]} />} />
          <CardBody className="space-y-5">
            <Facts items={[["Legal name", org.legal_name], ["Country", org.country], ["Registration number", org.registration_number], ["D-U-N-S number", org.duns_number], ["Website", org.website], ["Contact email", org.contact_email]]} />
            <div className="text-sm"><h3 className="text-xs text-muted">Documents</h3>{org.organization_documents.length === 0 ? <p>None</p> : <ul className="mt-1 space-y-1">{org.organization_documents.map((d) => <li key={d.id}><a className="underline underline-offset-4" href={`/api/admin/documents/${d.id}`}>{d.file_name}</a> <span className="text-muted">{formatBytes(d.size_bytes)}</span></li>)}</ul>}</div>
            {org.verification_status === "pending" && (
              <div className="flex gap-2">
                <ConfirmButton size="sm" destructive={false} action={`${api}/verification`} body={{ approve: true }} title="Approve verification?" description="Confirm that the documents match the details above." confirm="Approve" success="Organization verified">Approve</ConfirmButton>
                <ConfirmButton size="sm" variant="outline" action={`${api}/verification`} body={{ approve: false }} title="Decline verification?" description="The owner sees your explanation and can apply again." confirm="Decline" success="Verification declined" reason={{ name: "note", label: "What needs correcting" }}>Decline</ConfirmButton>
              </div>
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Subscription" action={sub && <StatusBadge {...SUBSCRIPTION[sub.status]} />} />
          <CardBody className="space-y-5">
            <Facts items={[["Plan", sub?.plans?.name], ["Period ends", formatDate(sub?.current_period_end ?? null)], ["Paystack subscription", sub?.paystack_subscription_code], ["Storage used", formatBytes(storage.data ?? 0)], ["App Store Connect", INTEGRATION[org.apple_integrations?.status ?? "disconnected"].label]]} />
            <div className="flex gap-2">
              {sub && <AssignPlanButton orgId={orgId} plans={must(plans)} current={sub.plan_id} />}
              {sub?.paystack_subscription_code && ["active", "past_due"].includes(sub.status) && <ConfirmButton size="sm" variant="outline" method="DELETE" action={`${api}/subscription`} title="Stop renewal?" description="Paystack will not charge this organization again. Its plan stays active until the period ends." confirm="Stop renewal" success="Renewal stopped">Stop renewal</ConfirmButton>}
            </div>
          </CardBody>
        </Card>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card><CardHeader title="Members" /><Table><thead><tr><Th>Member</Th><Th>Role</Th></tr></thead><tbody>{org.organization_members.map((m) => <tr key={m.id}><Td>{m.profiles?.full_name}<span className="block text-xs text-muted">{m.profiles?.email}</span></Td><Td className="capitalize text-muted">{m.role}</Td></tr>)}</tbody></Table></Card>
          <Card><CardHeader title="Applications" />{org.applications.length === 0 ? <EmptyState title="No applications">Nothing has passed validation yet.</EmptyState> : <Table><thead><tr><Th>Application</Th><Th>Created</Th></tr></thead><tbody>{org.applications.map((a) => <tr key={a.id}><Td>{a.name}<span className="block font-mono text-xs text-muted">{a.bundle_identifier}</span></Td><Td className="whitespace-nowrap text-muted">{formatDate(a.created_at)}</Td></tr>)}</tbody></Table>}</Card>
        </div>
        <Card><CardHeader title="Recent activity" /><AuditTable rows={must(logs)} showOrg /></Card>
      </div>
    </>
  );
}
