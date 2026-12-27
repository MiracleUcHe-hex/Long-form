import Link from "next/link";
import { AdminSearch, searchTerm } from "@/components/app/admin-search";
import { PageHeader, Pager, PAGE_SIZE, pageRange } from "@/components/app/page";
import { StatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { Table, Td, Th } from "@/components/ui/table";
import { must } from "@/lib/errors";
import { requireAdmin } from "@/lib/session";
import { VERIFICATION } from "@/lib/status";
import { serviceDb } from "@/lib/supabase/service";
import { formatDate } from "@/lib/utils";

export default async function AdminOrganizations({ searchParams }: PageProps<"/admin/organizations">) {
  await requireAdmin();
  const search = await searchParams;
  const q = searchTerm(search.q);
  const pending = search.show === "pending";
  const { page, from, to } = pageRange(search.page);
  let query = serviceDb().from("organizations").select("*, subscriptions(plans(name)), organization_members(count), applications(count)").order("created_at", { ascending: false }).range(from, to);
  if (q) query = query.ilike("name", `%${q}%`);
  if (pending) query = query.eq("verification_status", "pending");
  const rows = must(await query);
  return (
    <>
      <PageHeader title="Organizations" description={pending ? "Showing organizations waiting for verification." : undefined} action={pending && <Link href="/admin/organizations" className="text-sm underline underline-offset-4">Show all</Link>} />
      <AdminSearch label="Search by name" value={q} />
      <Card>
        {rows.length === 0 ? <EmptyState title="No organizations found">{pending ? "There is nothing to review." : "Try a different search."}</EmptyState> : (
          <Table>
            <thead><tr><Th>Organization</Th><Th>Plan</Th><Th>Members</Th><Th>Apps</Th><Th>Verification</Th><Th>Created</Th></tr></thead>
            <tbody>{rows.slice(0, PAGE_SIZE).map((o) => (
              <tr key={o.id}>
                <Td><Link href={`/admin/organizations/${o.id}`} className="font-medium underline-offset-4 hover:underline">{o.name}</Link>{o.suspended_at && <StatusBadge className="ml-2" label="Suspended" tone="bad" />}</Td>
                <Td className="text-muted">{o.subscriptions?.plans?.name}</Td><Td className="tabular-nums">{o.organization_members[0].count}</Td><Td className="tabular-nums">{o.applications[0].count}</Td>
                <Td><StatusBadge {...VERIFICATION[o.verification_status]} /></Td><Td className="whitespace-nowrap text-muted">{formatDate(o.created_at)}</Td>
              </tr>
            ))}</tbody>
          </Table>
        )}
      </Card>
      <Pager page={page} hasMore={rows.length > PAGE_SIZE} path="/admin/organizations" query={{ ...(q && { q }), ...(pending && { show: "pending" }) }} />
    </>
  );
}
