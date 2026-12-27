import { InvitationList } from "@/components/app/invitation-list";
import { CreateOrgForm } from "@/components/app/org-forms";
import { PageHeader } from "@/components/app/page";
import { Workspace } from "@/components/app/workspace";
import { Card, CardBody } from "@/components/ui/card";
import { myInvitations } from "@/lib/queries";
import { requireProfile } from "@/lib/session";

export default async function Onboarding() {
  const profile = await requireProfile();
  return (
    <Workspace>
      <PageHeader title="Create an organization" description="Apps, releases and team members belong to an organization. You will be its owner." />
      <div className="max-w-xl space-y-6">
        <InvitationList invitations={await myInvitations(profile.email)} />
        <Card><CardBody><CreateOrgForm email={profile.email} /></CardBody></Card>
      </div>
    </Workspace>
  );
}
