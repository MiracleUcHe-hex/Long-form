import type { Enums, Tables } from "@/lib/database.types";

export type Permission = Enums<"org_permission">;

export const PERMISSIONS: { value: Permission; label: string; description: string }[] = [
  { value: "apps.upload", label: "Upload builds", description: "Upload IPA files and create versions." },
  { value: "apps.download", label: "Download builds", description: "Download stored IPA files." },
  { value: "apps.manage", label: "Manage apps", description: "Delete versions and applications." },
  { value: "distribution.manage", label: "Manage releases", description: "Create releases and deliver builds to Apple." },
  { value: "integrations.manage", label: "Manage integrations", description: "Connect or disconnect App Store Connect." },
  { value: "members.manage", label: "Manage team", description: "Invite, edit and remove members." },
  { value: "billing.manage", label: "Manage billing", description: "Change plan and view payments." },
  { value: "activity.view", label: "View activity", description: "Read the organization's audit log." },
];
export const PERMISSION_VALUES = PERMISSIONS.map((p) => p.value) as [Permission, ...Permission[]];

export type Membership = Pick<Tables<"organization_members">, "id" | "user_id" | "role" | "permissions">;

export const can = (member: Membership, permission: Permission) =>
  member.role === "owner" || member.permissions.includes(permission);

/**
 * Prevents privilege escalation by members who manage the team: they cannot touch owners or
 * themselves, create owners, or grant a permission they do not hold. Returns the objection, or null.
 */
export function memberChangeProblem(
  actor: Membership,
  target: Pick<Membership, "user_id" | "role"> | null,
  grant?: { role: "owner" | "member"; permissions: Permission[] },
): string | null {
  if (actor.role === "owner") return null;
  if (!can(actor, "members.manage")) return "You do not have permission to manage the team.";
  if (target?.role === "owner" || grant?.role === "owner") return "Only an owner can manage owners.";
  if (target?.user_id === actor.user_id) return "You cannot change your own access.";
  const extra = grant?.permissions.find((p) => !can(actor, p));
  return extra ? "You can only grant permissions that you have yourself." : null;
}
