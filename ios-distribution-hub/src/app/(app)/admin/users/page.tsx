import { ConfirmButton } from "@/components/app/action-button";
import { AdminSearch, searchTerm } from "@/components/app/admin-search";
import { PageHeader, Pager, PAGE_SIZE, pageRange } from "@/components/app/page";
import { StatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { Table, Td, Th } from "@/components/ui/table";
import { must } from "@/lib/errors";
import { requireAdmin } from "@/lib/session";
import { serviceDb } from "@/lib/supabase/service";
import { formatDate } from "@/lib/utils";

export default async function AdminUsers({ searchParams }: PageProps<"/admin/users">) {
  await requireAdmin();
  const search = await searchParams;
  const q = searchTerm(search.q);
  const { page, from, to } = pageRange(search.page);
  let query = serviceDb().from("profiles").select("*, organization_members(role, organizations(name))").order("created_at", { ascending: false }).range(from, to);
  if (q) query = query.or(`email.ilike."%${q}%",full_name.ilike."%${q}%"`);
  const rows = must(await query);
  return (
    <>
      <PageHeader title="Users" />
      <AdminSearch label="Search by name or email" value={q} />
      <Card>
        {rows.length === 0 ? <EmptyState title="No users found">Try a different search.</EmptyState> : (
          <Table>
            <thead><tr><Th>User</Th><Th>Organizations</Th><Th>Status</Th><Th>Registered</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>{rows.slice(0, PAGE_SIZE).map((u) => (
              <tr key={u.id}>
                <Td><span className="block font-medium">{u.full_name || "No name"}</span><span className="text-xs text-muted">{u.email}</span></Td>
                <Td className="min-w-40 text-muted">{u.platform_role === "super_admin" ? "Platform administrator" : u.organization_members.map((m) => `${m.organizations?.name} (${m.role})`).join(", ") || "None"}</Td>
                <Td>{u.suspended_at ? <><StatusBadge label="Suspended" tone="bad" /><span className="mt-1 block max-w-52 text-xs text-muted">{u.suspension_reason}</span></> : <StatusBadge label="Active" tone="ok" />}</Td>
                <Td className="whitespace-nowrap text-muted">{formatDate(u.created_at)}</Td>
                <Td className="text-right">{u.platform_role !== "super_admin" && (u.suspended_at
                  ? <ConfirmButton size="sm" variant="outline" destructive={false} action={`/api/admin/users/${u.id}/suspension`} body={{ suspend: false }} title={`Reinstate ${u.email}?`} description="They can sign in again." confirm="Reinstate" success="User reinstated">Reinstate</ConfirmButton>
                  : <ConfirmButton size="sm" variant="outline" action={`/api/admin/users/${u.id}/suspension`} body={{ suspend: true }} title={`Suspend ${u.email}?`} description="They lose access immediately, in every organization." confirm="Suspend" success="User suspended" reason={{ name: "reason", label: "Reason" }}>Suspend</ConfirmButton>)}</Td>
              </tr>
            ))}</tbody>
          </Table>
        )}
      </Card>
      <Pager page={page} hasMore={rows.length > PAGE_SIZE} path="/admin/users" query={q ? { q } : {}} />
    </>
  );
}
