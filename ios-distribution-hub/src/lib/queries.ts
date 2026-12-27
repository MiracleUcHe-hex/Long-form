import "server-only";
import { cache } from "react";
import { must } from "@/lib/errors";
import { serviceDb } from "@/lib/supabase/service";
import { userDb } from "@/lib/supabase/server";

export const myOrganizations = cache(async (userId: string) => {
  const rows = must(await (await userDb()).from("organization_members").select("organizations!inner(id, name)").eq("user_id", userId));
  return rows.map((r) => r.organizations).sort((a, b) => a.name.localeCompare(b.name));
});

/** Open invitations addressed to this person's own, verified email address. */
export async function myInvitations(email: string) {
  return must(await serviceDb().from("organization_invitations").select("id, role, expires_at, organizations!inner(name)")
    .eq("email", email).eq("status", "pending").gt("expires_at", new Date().toISOString()));
}

/** Signed icon URLs for paths taken from rows the caller was already allowed to read. */
export async function iconUrls(paths: (string | null)[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (unique.length === 0) return new Map();
  const { data } = await serviceDb().storage.from("app-icons").createSignedUrls(unique, 3600);
  return new Map((data ?? []).flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl] as const] : [])));
}

export async function orgPlan(orgId: string) {
  const db = serviceDb();
  const [plans, storage] = await Promise.all([db.rpc("effective_plan", { p_org: orgId }), db.rpc("organization_storage_bytes", { p_org: orgId })]);
  return { plan: must(plans)[0], storageUsed: storage.data ?? 0 };
}
