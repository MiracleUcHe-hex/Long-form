import Link from "next/link";
import { AdminSearch, searchTerm } from "@/components/app/admin-search";
import { PageHeader, Pager, PAGE_SIZE, pageRange } from "@/components/app/page";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { Table, Td, Th } from "@/components/ui/table";
import { must } from "@/lib/errors";
import { requireAdmin } from "@/lib/session";
import { SIGNING } from "@/lib/status";
import { serviceDb } from "@/lib/supabase/service";
import { formatDate } from "@/lib/utils";

export default async function AdminApplications({ searchParams }: PageProps<"/admin/applications">) {
  await requireAdmin();
  const search = await searchParams;
  const q = searchTerm(search.q);
  const { page, from, to } = pageRange(search.page);
  let query = serviceDb().from("applications").select("id, name, bundle_identifier, created_at, organizations!inner(id, name), current:app_versions!applications_current_version_fkey(version, build_number, signing)").order("created_at", { ascending: false }).range(from, to);
  if (q) query = query.or(`name.ilike."%${q}%",bundle_identifier.ilike."%${q}%"`);
  const rows = must(await query);
  return (
    <>
      <PageHeader title="Applications" description="Records across all organizations." />
      <AdminSearch label="Search by name or bundle identifier" value={q} />
      <Card>
        {rows.length === 0 ? <EmptyState title="No applications found">Applications appear after their first build passes validation.</EmptyState> : (
          <Table>
            <thead><tr><Th>Application</Th><Th>Organization</Th><Th>Current version</Th><Th>Signed for</Th><Th>Created</Th></tr></thead>
            <tbody>{rows.slice(0, PAGE_SIZE).map((a) => {
              const signing = a.current?.signing as { type?: string; team_id?: string } | undefined;
              return (
                <tr key={a.id}><Td className="font-medium">{a.name}<span className="block font-mono text-xs font-normal text-muted">{a.bundle_identifier}</span></Td><Td><Link className="underline-offset-4 hover:underline" href={`/admin/organizations/${a.organizations.id}`}>{a.organizations.name}</Link></Td><Td className="whitespace-nowrap tabular-nums">{a.current ? `${a.current.version} (${a.current.build_number})` : "–"}</Td><Td className="text-muted">{signing?.type ? SIGNING[signing.type] : "–"}{signing?.team_id && <span className="block font-mono text-xs">{signing.team_id}</span>}</Td><Td className="whitespace-nowrap text-muted">{formatDate(a.created_at)}</Td></tr>
              );
            })}</tbody>
          </Table>
        )}
      </Card>
      <Pager page={page} hasMore={rows.length > PAGE_SIZE} path="/admin/applications" query={q ? { q } : {}} />
    </>
  );
}
