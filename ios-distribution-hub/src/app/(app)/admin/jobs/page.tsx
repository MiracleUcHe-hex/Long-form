import Link from "next/link";
import { ActionButton } from "@/components/app/action-button";
import { AutoRefresh } from "@/components/app/auto-refresh";
import { PageHeader, Pager, PAGE_SIZE, pageRange } from "@/components/app/page";
import { StatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { Table, Td, Th } from "@/components/ui/table";
import { must } from "@/lib/errors";
import { requireAdmin } from "@/lib/session";
import { JOB, JOB_TYPE } from "@/lib/status";
import { serviceDb } from "@/lib/supabase/service";
import { cn, formatDate } from "@/lib/utils";

const FILTERS = { all: "All", active: "Waiting or running", failed: "Failed" };

export default async function AdminJobs({ searchParams }: PageProps<"/admin/jobs">) {
  await requireAdmin();
  const search = await searchParams;
  const show = search.show === "active" || search.show === "failed" ? search.show : "all";
  const { page, from, to } = pageRange(search.page);
  let query = serviceDb().from("processing_jobs").select("*, organizations(name), ipa_uploads(file_name, file_deleted_at)").order("created_at", { ascending: false }).range(from, to);
  if (show === "active") query = query.in("status", ["queued", "running"]);
  if (show === "failed") query = query.eq("status", "failed");
  const rows = must(await query);
  return (
    <>
      <AutoRefresh active={rows.some((j) => j.status === "queued" || j.status === "running")} />
      <PageHeader title="Processing jobs" />
      <nav aria-label="Filter jobs" className="mb-4 flex gap-1 overflow-x-auto">{Object.entries(FILTERS).map(([key, label]) => <Link key={key} href={`/admin/jobs?show=${key}`} aria-current={show === key ? "page" : undefined} className={cn("whitespace-nowrap rounded-md px-3 py-1.5 text-sm", show === key ? "bg-raised font-medium" : "text-muted hover:text-foreground")}>{label}</Link>)}</nav>
      <Card>
        {rows.length === 0 ? <EmptyState title="No jobs here">Uploads, deliveries and Apple syncs create jobs.</EmptyState> : (
          <Table>
            <thead><tr><Th>Job</Th><Th>Organization</Th><Th>Status</Th><Th>Attempts</Th><Th>Created</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>{rows.slice(0, PAGE_SIZE).map((j) => (
              <tr key={j.id}>
                <Td className="min-w-44">{JOB_TYPE[j.type]}<span className="block max-w-56 truncate text-xs text-muted">{j.ipa_uploads?.file_name}</span></Td><Td className="text-muted">{j.organizations?.name}</Td>
                <Td><StatusBadge {...JOB[j.status]} />{j.last_error && <span className="mt-1 block max-w-64 text-xs text-muted">{j.last_error} <span className="font-mono">{j.error_code}</span></span>}</Td>
                <Td className="tabular-nums">{j.attempts} of {j.max_attempts}</Td><Td className="whitespace-nowrap text-muted">{formatDate(j.created_at, true)}</Td>
                <Td className="text-right">{j.status === "failed" && !j.ipa_uploads?.file_deleted_at && <ActionButton size="sm" variant="outline" action={`/api/admin/jobs/${j.id}/retry`} success="Job queued again">Retry</ActionButton>}</Td>
              </tr>
            ))}</tbody>
          </Table>
        )}
      </Card>
      <Pager page={page} hasMore={rows.length > PAGE_SIZE} path="/admin/jobs" query={{ show }} />
    </>
  );
}
