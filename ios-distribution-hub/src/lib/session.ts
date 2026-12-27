import "server-only";
import { notFound as notFoundPage, redirect } from "next/navigation";
import { cache } from "react";
import type { Tables } from "@/lib/database.types";
import type { Membership } from "@/lib/permissions";
import { serviceDb } from "@/lib/supabase/service";
import { userDb } from "@/lib/supabase/server";

export type Profile = Tables<"profiles">;
export type Organization = Tables<"organizations">;

/** The verified user behind this request, or null. Suspension is checked on every request. */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const { data } = await (await userDb()).auth.getUser();
  if (!data.user) return null;
  const { data: profile } = await serviceDb().from("profiles").select("*").eq("id", data.user.id).maybeSingle();
  return profile;
});

export const getMembership = cache(
  async (orgId: string, userId: string): Promise<{ org: Organization; member: Membership } | null> => {
    if (!/^[0-9a-f-]{36}$/i.test(orgId)) return null;
    const { data } = await serviceDb()
      .from("organization_members")
      .select("id, user_id, role, permissions, organizations!inner(*)")
      .eq("organization_id", orgId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!data) return null;
    const { organizations, ...member } = data;
    return { org: organizations, member };
  },
);

// Page guards ----------------------------------------------------------------
export async function requireProfile(): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (profile.suspended_at) redirect("/suspended");
  return profile;
}

/** For organization pages. Non-members get the same 404 as a nonexistent organization. */
export async function requireOrg(orgId: string) {
  const profile = await requireProfile();
  const membership = await getMembership(orgId, profile.id);
  if (!membership) notFoundPage();
  return { profile, ...membership, db: await userDb() };
}

export async function requireAdmin(): Promise<Profile> {
  const profile = await requireProfile();
  if (profile.platform_role !== "super_admin") notFoundPage();
  return profile;
}
