import { AuditTable } from "@/components/app/audit-table";
import { PageHeader, Pager, PAGE_SIZE, pageRange } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { Alert, EmptyState } from "@/components/ui/feedback";
import { must } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { requireOrg } from "@/lib/session";

export default async function ActivityPage({ params, searchParams }: PageProps<"/org/[orgId]/activity">) {
  const { orgId } = await params;
  const { db, member } = await requireOrg(orgId);
  if (!can(member, "activity.view")) return <Alert>Ask an owner for the “View activity” permission to read this log.</Alert>;
  const { page, from, to } = pageRange((await searchParams).page);
  const rows = must(await db.from("audit_logs").select("*, profiles(full_name, email)").eq("organization_id", orgId).order("created_at", { ascending: false }).range(from, to));
  return (
    <>
      <PageHeader title="Activity" description="A permanent record of what happened in this organization. Entries cannot be edited or deleted." />
      <Card>{rows.length === 0 ? <EmptyState title="Nothing on this page">Actions in your organization are listed here as they happen.</EmptyState> : <AuditTable rows={rows.slice(0, PAGE_SIZE)} />}</Card>
      <Pager page={page} hasMore={rows.length > PAGE_SIZE} path={`/org/${orgId}/activity`} />
    </>
  );
}
