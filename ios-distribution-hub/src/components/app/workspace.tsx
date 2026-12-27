import type { ReactNode } from "react";
import { Shell, type NavItem } from "@/components/app/shell";
import { myOrganizations } from "@/lib/queries";
import { requireProfile } from "@/lib/session";

/** Server wrapper that loads what the shell shows on every signed-in page. */
export async function Workspace({ nav = [], current = null, children }: { nav?: NavItem[]; current?: string | null; children: ReactNode }) {
  const profile = await requireProfile();
  const orgs = await myOrganizations(profile.id);
  return (
    <Shell nav={nav} current={current} orgs={orgs} isAdmin={profile.platform_role === "super_admin"} user={{ name: profile.full_name, email: profile.email }}>
      {children}
    </Shell>
  );
}
