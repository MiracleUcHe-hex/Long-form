import { AcceptInvitation } from "@/components/app/org-forms";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";

export function InvitationList({ invitations }: { invitations: { id: string; role: string; expires_at: string; organizations: { name: string } }[] }) {
  if (invitations.length === 0) return null;
  return (
    <Card>
      <CardHeader title="Invitations" description="These organizations invited you to join." />
      <CardBody className="space-y-4">
        {invitations.map((invite) => (
          <div key={invite.id} className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-sm font-medium">{invite.organizations.name}</p><p className="text-sm text-muted">Join as {invite.role}. Expires {formatDate(invite.expires_at)}.</p></div>
            <AcceptInvitation id={invite.id} />
          </div>
        ))}
      </CardBody>
    </Card>
  );
}
