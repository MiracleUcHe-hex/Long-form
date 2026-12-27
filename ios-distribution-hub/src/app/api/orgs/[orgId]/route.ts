import { audit, route } from "@/lib/api";
import { forbidden, must } from "@/lib/errors";
import { organizationSchema } from "@/lib/schemas";

export const PATCH = route({ access: "org", body: organizationSchema }, async (ctx) => {
  const { body, db, org, member } = ctx;
  if (member.role !== "owner") throw forbidden("Only an owner can edit the organization.");
  // Verification covers specific legal details; changing them requires a new review.
  const identityChanged = (["legal_name", "registration_number", "country", "duns_number"] as const).some((key) => body[key] !== org[key]);
  const reset = identityChanged && org.verification_status !== "unverified";
  must(await db.from("organizations").update({
    ...body, ...(reset ? { verification_status: "unverified" as const, verified_at: null, verification_note: null } : {}),
  }).eq("id", org.id).select("id"));
  await audit(ctx, "organization.updated", "organization", org.id, { verification_reset: reset });
});
