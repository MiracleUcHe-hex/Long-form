import { route } from "@/lib/api";
import { must } from "@/lib/errors";

export const POST = route({ access: "user" }, async ({ db, profile, params }) => ({
  organization_id: must(await db.rpc("accept_invitation", { p_invitation: params.invitationId, p_user: profile.id })),
}));
