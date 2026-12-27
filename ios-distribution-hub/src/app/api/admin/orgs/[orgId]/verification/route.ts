import { route } from "@/lib/api";
import { check } from "@/lib/errors";
import { verificationReviewSchema } from "@/lib/schemas";

export const POST = route({ access: "admin", body: verificationReviewSchema }, async ({ body, db, profile, params, ip }) => {
  const { error } = await db.rpc("admin_review_verification", { p_admin: profile.id, p_org: params.orgId, p_approve: body.approve, p_note: body.note, p_ip: ip });
  check({ error });
});
