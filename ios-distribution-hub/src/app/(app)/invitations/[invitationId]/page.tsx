import { InvitationList } from "@/components/app/invitation-list";
import { PageHeader } from "@/components/app/page";
import { Workspace } from "@/components/app/workspace";
import { Alert } from "@/components/ui/feedback";
import { myInvitations } from "@/lib/queries";
import { requireProfile } from "@/lib/session";

export default async function Invitation({ params }: PageProps<"/invitations/[invitationId]">) {
  const { invitationId } = await params;
  const profile = await requireProfile();
  const invitations = (await myInvitations(profile.email)).filter((i) => i.id === invitationId);
  return (
    <Workspace>
      <PageHeader title="Join an organization" />
      {invitations.length > 0 ? <InvitationList invitations={invitations} /> : (
        <Alert tone="warn" title="This invitation is not available">It may have expired, been withdrawn or already been used, or it was sent to a different address. You are signed in as {profile.email}.</Alert>
      )}
    </Workspace>
  );
}
