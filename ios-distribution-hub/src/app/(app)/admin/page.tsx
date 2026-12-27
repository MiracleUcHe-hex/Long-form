import Link from "next/link";
import { AuditTable } from "@/components/app/audit-table";
import { PageHeader } from "@/components/app/page";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { must } from "@/lib/errors";
import { requireAdmin } from "@/lib/session";
import { serviceDb } from "@/lib/supabase/service";
import { cn, formatBytes } from "@/lib/utils";

export default async function AdminOverview() {
  await requireAdmin();
  const db = serviceDb();
  const [stats, activity] = await Promise.all([
    db.rpc("admin_overview"),
    db.from("audit_logs").select("*, profiles(full_name, email), organizations(name)").order("created_at", { ascending: false }).limit(12),
  ]);
  const s = must(stats) as Record<string, number>;
  const rows = must(activity);
  const figures: [string, string | number, string, boolean?][] = [
    ["Users", s.users, "/admin/users"], ["Organizations", s.organizations, "/admin/organizations"],
    ["Applications", s.applications, "/admin/applications"], ["IPA uploads", s.uploads, "/admin/jobs"],
    ["Storage in use", formatBytes(s.storage_bytes), "/admin/applications"], ["Paid subscriptions", s.active_subscriptions, "/admin/billing"],
    ["Jobs waiting or running", s.jobs_pending, "/admin/jobs?show=active"], ["Failed jobs", s.jobs_failed, "/admin/jobs?show=failed", s.jobs_failed > 0],
    ["Verifications to review", s.verifications_pending, "/admin/organizations?show=pending", s.verifications_pending > 0],
  ];
  return (
    <>
      <PageHeader title="Administration" />
      <div className="space-y-6">
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3">
          {figures.map(([label, value, href, attention]) => (
            <Link key={label} href={href} className="bg-surface px-4 py-4 last:col-span-2 hover:bg-raised sm:px-5 sm:last:col-span-1"><dt className="text-sm text-muted">{label}</dt><dd className={cn("mt-1 text-xl font-semibold tabular-nums", attention && "text-warn")}>{value}</dd></Link>
          ))}
        </dl>
        <Card>
          <CardHeader title="Recent activity" action={<Link href="/admin/audit" className="text-sm text-muted hover:text-foreground">Full log</Link>} />
          {rows.length === 0 ? <EmptyState title="No activity yet">Actions across the platform appear here.</EmptyState> : <AuditTable rows={rows} showOrg />}
        </Card>
      </div>
    </>
  );
}
