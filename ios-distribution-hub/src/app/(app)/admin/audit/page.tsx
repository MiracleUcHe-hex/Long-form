import Link from "next/link";
import { AuditTable } from "@/components/app/audit-table";
import { PageHeader, Pager, PAGE_SIZE, pageRange } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { must } from "@/lib/errors";
import { requireAdmin } from "@/lib/session";
import { serviceDb } from "@/lib/supabase/service";
import { cn } from "@/lib/utils";

export default async function AdminAudit({ searchParams }: PageProps<"/admin/audit">) {
  await requireAdmin();
  const search = await searchParams;
  const adminOnly = search.show === "admin";
  const { page, from, to } = pageRange(search.page);
  let query = serviceDb().from("audit_logs").select("*, profiles(full_name, email), organizations(name)").order("created_at", { ascending: false }).range(from, to);
  if (adminOnly) query = query.eq("is_admin_action", true);
  const rows = must(await query);
  return (
    <>
      <PageHeader title="Audit log" description="Append-only. The database refuses edits and deletions." />
      <nav aria-label="Filter log" className="mb-4 flex gap-1">{([["all", "Everything"], ["admin", "Administrators only"]] as const).map(([key, label]) => <Link key={key} href={`/admin/audit?show=${key}`} aria-current={(key === "admin") === adminOnly ? "page" : undefined} className={cn("rounded-md px-3 py-1.5 text-sm", (key === "admin") === adminOnly ? "bg-raised font-medium" : "text-muted hover:text-foreground")}>{label}</Link>)}</nav>
      <Card>{rows.length === 0 ? <EmptyState title="No entries">Actions are recorded here as they happen.</EmptyState> : <AuditTable rows={rows.slice(0, PAGE_SIZE)} showOrg />}</Card>
      <Pager page={page} hasMore={rows.length > PAGE_SIZE} path="/admin/audit" query={{ show: adminOnly ? "admin" : "all" }} />
    </>
  );
}
