import type { NavItem } from "@/components/app/shell";
import { Workspace } from "@/components/app/workspace";
import { Alert } from "@/components/ui/feedback";
import { can } from "@/lib/permissions";
import { requireOrg } from "@/lib/session";

export default async function OrgLayout({ params, children }: LayoutProps<"/org/[orgId]">) {
  const { orgId } = await params;
  const { org, member } = await requireOrg(orgId);
  const base = `/org/${orgId}`;
  const nav: NavItem[] = [
    { label: "Overview", href: base, icon: "LayoutDashboard" },
    { label: "Applications", href: `${base}/apps`, icon: "AppWindow" },
    { label: "Uploads", href: `${base}/uploads`, icon: "Upload" },
    { label: "Releases", href: `${base}/distribution`, icon: "Rocket" },
    { label: "Integrations", href: `${base}/integrations`, icon: "Plug" },
    { label: "Team", href: `${base}/team`, icon: "Users" },
    ...(can(member, "activity.view") ? [{ label: "Activity", href: `${base}/activity`, icon: "Activity" } as const] : []),
    ...(can(member, "billing.manage") ? [{ label: "Billing", href: `${base}/billing`, icon: "CreditCard" } as const] : []),
    { label: "Settings", href: `${base}/settings`, icon: "Settings" },
  ];
  return (
    <Workspace nav={nav} current={orgId}>
      {org.suspended_at && <div className="mb-6"><Alert tone="bad" title="This organization is suspended">You can view records, but uploads, downloads, releases and changes are turned off. {org.suspension_reason}</Alert></div>}
      {children}
    </Workspace>
  );
}
