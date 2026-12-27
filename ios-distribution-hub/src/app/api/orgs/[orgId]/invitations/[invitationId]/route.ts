import { audit, route } from "@/lib/api";
import { must, notFound } from "@/lib/errors";

export const DELETE = route({ access: "org", permission: "members.manage" }, async (ctx) => {
  const { db, org, params } = ctx;
  const [invite] = must(await db.from("organization_invitations").update({ status: "revoked" })
    .eq("id", params.invitationId).eq("organization_id", org.id).eq("status", "pending").select("id, email"));
  if (!invite) throw notFound("Invitation");
  await audit(ctx, "member.invitation_revoked", "invitation", invite.id, { email: invite.email });
});
