import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { InvitationList } from "@/components/app/invitation-list";
import { PageHeader } from "@/components/app/page";
import { Workspace } from "@/components/app/workspace";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { myInvitations, myOrganizations } from "@/lib/queries";
import { requireProfile } from "@/lib/session";

export default async function Dashboard() {
  const profile = await requireProfile();
  const [orgs, invitations] = await Promise.all([myOrganizations(profile.id), myInvitations(profile.email)]);
  if (invitations.length === 0) {
    if (orgs.length === 1) redirect(`/org/${orgs[0].id}`);
    if (orgs.length === 0) redirect(profile.platform_role === "super_admin" ? "/admin" : "/onboarding");
  }
  return (
    <Workspace>
      <PageHeader title="Your organizations" action={<Button asChild variant="outline"><Link href="/onboarding">New organization</Link></Button>} />
      <div className="space-y-6">
        <InvitationList invitations={invitations} />
        {orgs.length > 0 && (
          <Card className="divide-y">
            {orgs.map((org) => (
              <Link key={org.id} href={`/org/${org.id}`} className="flex items-center justify-between px-5 py-4 text-sm font-medium hover:bg-raised">{org.name}<ChevronRight aria-hidden className="size-4 text-subtle" /></Link>
            ))}
          </Card>
        )}
      </div>
    </Workspace>
  );
}
