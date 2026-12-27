import { audit, route } from "@/lib/api";
import { ApiError, forbidden, must } from "@/lib/errors";

export const POST = route({ access: "org" }, async (ctx) => {
  const { db, org, member } = ctx;
  if (member.role !== "owner") throw forbidden("Only an owner can request verification.");
  if (!org.legal_name || !org.country || !org.registration_number) {
    throw new ApiError(422, "INCOMPLETE", "Save the legal name, country and registration number first.");
  }
  const { count } = await db.from("organization_documents").select("id", { count: "exact", head: true }).eq("organization_id", org.id);
  if (!count) throw new ApiError(422, "INCOMPLETE", "Add at least one registration document first.");
  const updated = must(await db.from("organizations").update({ verification_status: "pending", verification_note: null })
    .eq("id", org.id).in("verification_status", ["unverified", "rejected"]).select("id"));
  if (updated.length === 0) throw new ApiError(409, "INVALID_STATE", "Verification has already been requested.");
  await audit(ctx, "organization.verification_requested", "organization", org.id);
});
