import Link from "next/link";
import { AppIcon } from "@/components/app/app-icon";
import { PageHeader, Pager, PAGE_SIZE, pageRange } from "@/components/app/page";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { Table, Td, Th } from "@/components/ui/table";
import type { Enums } from "@/lib/database.types";
import { must } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { iconUrls } from "@/lib/queries";
import { requireOrg } from "@/lib/session";
import { DISTRIBUTION, METHOD } from "@/lib/status";
import { cn, formatDate } from "@/lib/utils";

const FILTERS: Record<string, { label: string; statuses?: Enums<"distribution_status">[] }> = {
  all: { label: "All" },
  preparing: { label: "Preparing", statuses: ["draft", "uploaded", "validating", "ready_for_submission"] },
  apple: { label: "With Apple", statuses: ["submitted", "in_review", "approved"] },
  available: { label: "Available", statuses: ["available"] },
  problems: { label: "Needs attention", statuses: ["rejected", "failed"] },
};

export default async function Releases({ params, searchParams }: PageProps<"/org/[orgId]/distribution">) {
  const { orgId } = await params;
  const search = await searchParams;
  const show = typeof search.show === "string" && search.show in FILTERS ? search.show : "all";
  const { page, from, to } = pageRange(search.page);
  const { db, member } = await requireOrg(orgId);
  let query = db.from("distribution_records")
    .select("id, status, method, recipient_name, release_date, updated_at, error_message, applications!inner(name, icon_path), app_versions(version, build_number)")
    .eq("organization_id", orgId).order("updated_at", { ascending: false }).range(from, to);
  const { statuses } = FILTERS[show];
  if (statuses) query = query.in("status", statuses);
  const rows = must(await query);
  const icons = await iconUrls(rows.map((r) => r.applications.icon_path));
  const path = `/org/${orgId}/distribution`;
  return (
    <>
      <PageHeader title="Releases" description="One record for each build you send through an Apple distribution method."
        action={can(member, "distribution.manage") && <Button asChild><Link href={`${path}/new`}>Create release</Link></Button>} />
      <nav aria-label="Filter releases" className="mb-4 flex gap-1 overflow-x-auto">
        {Object.entries(FILTERS).map(([key, { label }]) => (
          <Link key={key} href={`${path}?show=${key}`} aria-current={show === key ? "page" : undefined} className={cn("whitespace-nowrap rounded-md px-3 py-1.5 text-sm", show === key ? "bg-raised font-medium" : "text-muted hover:text-foreground")}>{label}</Link>
        ))}
      </nav>
      <Card>
        {rows.length === 0 ? (
          <EmptyState title={show === "all" ? "No releases yet" : "Nothing here right now"}>{show === "all" ? "Create a release from a validated build to follow it through submission, review and availability." : "No releases match this filter."}</EmptyState>
        ) : (
          <Table>
            <thead><tr><Th>Application</Th><Th>Build</Th><Th>Method</Th><Th>Status</Th><Th>Released</Th><Th>Updated</Th></tr></thead>
            <tbody>{rows.slice(0, PAGE_SIZE).map((r) => (
              <tr key={r.id}>
                <Td><Link href={`${path}/${r.id}`} className="flex items-center gap-3 font-medium hover:underline"><AppIcon className="size-8" url={icons.get(r.applications.icon_path ?? "")} />{r.applications.name}</Link></Td>
                <Td className="whitespace-nowrap tabular-nums text-muted">{r.app_versions ? `${r.app_versions.version} (${r.app_versions.build_number})` : "None yet"}</Td>
                <Td className="text-muted">{METHOD[r.method]}{r.recipient_name && <span className="block text-xs">for {r.recipient_name}</span>}</Td>
                <Td><StatusBadge {...DISTRIBUTION[r.status]} />{r.error_message && <span className="mt-1 block max-w-60 truncate text-xs text-muted" title={r.error_message}>{r.error_message}</span>}</Td>
                <Td className="whitespace-nowrap text-muted">{formatDate(r.release_date)}</Td>
                <Td className="whitespace-nowrap text-muted">{formatDate(r.updated_at)}</Td>
              </tr>
            ))}</tbody>
          </Table>
        )}
      </Card>
      <Pager page={page} hasMore={rows.length > PAGE_SIZE} path={path} query={{ show }} />
    </>
  );
}
