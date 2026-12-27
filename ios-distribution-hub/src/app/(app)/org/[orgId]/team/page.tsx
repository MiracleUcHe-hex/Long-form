import { ConfirmButton } from "@/components/app/action-button";
import { CopyInviteButton, EditMemberButton, InviteButton } from "@/components/app/org-forms";
import { PageHeader } from "@/components/app/page";
import { Card, CardHeader } from "@/components/ui/card";
import { Table, Td, Th } from "@/components/ui/table";
import { must } from "@/lib/errors";
import { can, memberChangeProblem, PERMISSIONS, PERMISSION_VALUES } from "@/lib/permissions";
import { requireOrg } from "@/lib/session";
import { formatDate } from "@/lib/utils";

const LABELS = Object.fromEntries(PERMISSIONS.map((p) => [p.value, p.label]));

export default async function Team({ params }: PageProps<"/org/[orgId]/team">) {
  const { orgId } = await params;
  const { db, member: me, org } = await requireOrg(orgId);
  const manage = can(me, "members.manage") && !org.suspended_at;
  const [membersResult, invitesResult] = await Promise.all([
    db.from("organization_members").select("id, user_id, role, permissions, created_at, profiles!inner(full_name, email)").eq("organization_id", orgId).order("created_at"),
    db.from("organization_invitations").select("id, email, role, expires_at").eq("organization_id", orgId).eq("status", "pending").gt("expires_at", new Date().toISOString()).order("created_at"),
  ]);
  const grant = { grantable: PERMISSION_VALUES.filter((p) => can(me, p)), canMakeOwner: me.role === "owner" };
  const invites = must(invitesResult);
  return (
    <>
      <PageHeader title="Team" action={manage && <InviteButton orgId={orgId} {...grant} />} />
      <div className="space-y-6">
        <Card>
          <Table>
            <thead><tr><Th>Member</Th><Th>Access</Th><Th>Joined</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>{must(membersResult).map((m) => {
              const name = m.profiles.full_name || m.profiles.email;
              const self = m.user_id === me.user_id;
              const editable = manage && memberChangeProblem(me, m) === null;
              return (
                <tr key={m.id}>
                  <Td><span className="block font-medium">{name}{self && <span className="font-normal text-muted"> (you)</span>}</span><span className="text-xs text-muted">{m.profiles.email}</span></Td>
                  <Td className="min-w-52 max-w-xs text-muted">{m.role === "owner" ? <span className="text-foreground">Owner</span> : m.permissions.map((p) => LABELS[p]).join(", ") || "View only"}</Td>
                  <Td className="whitespace-nowrap text-muted">{formatDate(m.created_at)}</Td>
                  <Td><div className="flex justify-end gap-2">
                    {editable && <EditMemberButton orgId={orgId} member={{ id: m.id, name, role: m.role, permissions: m.permissions }} {...grant} />}
                    {(editable || self) && <ConfirmButton size="sm" variant="ghost" method="DELETE" action={`/api/orgs/${orgId}/members/${m.id}`} title={self ? `Leave ${org.name}?` : `Remove ${name}?`} description="They lose access immediately. Their past activity stays in the log." confirm={self ? "Leave organization" : "Remove member"} success={self ? "You left the organization" : "Member removed"} redirectTo={self ? "/dashboard" : undefined}>{self ? "Leave" : "Remove"}</ConfirmButton>}
                  </div></Td>
                </tr>
              );
            })}</tbody>
          </Table>
        </Card>
        {invites.length > 0 && (
          <Card>
            <CardHeader title="Open invitations" />
            <Table>
              <thead><tr><Th>Email</Th><Th>Role</Th><Th>Expires</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
              <tbody>{invites.map((i) => (
                <tr key={i.id}><Td>{i.email}</Td><Td className="capitalize text-muted">{i.role}</Td><Td className="whitespace-nowrap text-muted">{formatDate(i.expires_at)}</Td>
                  <Td><div className="flex justify-end gap-2"><CopyInviteButton id={i.id} />{manage && <ConfirmButton size="sm" variant="ghost" method="DELETE" action={`/api/orgs/${orgId}/invitations/${i.id}`} title="Withdraw this invitation?" description={`${i.email} will no longer be able to join with it.`} confirm="Withdraw" success="Invitation withdrawn">Withdraw</ConfirmButton>}</div></Td></tr>
              ))}</tbody>
            </Table>
          </Card>
        )}
      </div>
    </>
  );
}
