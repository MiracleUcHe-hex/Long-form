import { PasswordForm, ProfileForm } from "@/components/app/account-forms";
import { Facts, PageHeader } from "@/components/app/page";
import { Workspace } from "@/components/app/workspace";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { requireProfile } from "@/lib/session";
import { formatDate } from "@/lib/utils";

export default async function Account() {
  const profile = await requireProfile();
  return (
    <Workspace>
      <PageHeader title="Account settings" />
      <div className="max-w-xl space-y-6">
        <Card><CardHeader title="Profile" /><CardBody className="space-y-5"><Facts items={[["Email", profile.email], ["Member since", formatDate(profile.created_at)]]} /><ProfileForm name={profile.full_name} /></CardBody></Card>
        <Card><CardHeader title="Password" description="Changing it signs you out everywhere else." /><CardBody><PasswordForm /></CardBody></Card>
      </div>
    </Workspace>
  );
}
