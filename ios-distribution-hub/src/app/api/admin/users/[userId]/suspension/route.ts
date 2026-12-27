import { route } from "@/lib/api";
import { check } from "@/lib/errors";
import { suspensionSchema } from "@/lib/schemas";

export const POST = route({ access: "admin", body: suspensionSchema }, async ({ body, db, profile, params, ip }) => {
  const { error } = await db.rpc("admin_set_user_suspension", { p_admin: profile.id, p_user: params.userId, p_suspend: body.suspend, p_reason: body.reason, p_ip: ip });
  check({ error });
  // Also stops new sign-ins and token refreshes at the auth server.
  const { error: ban } = await db.auth.admin.updateUserById(params.userId, { ban_duration: body.suspend ? "876000h" : "none" });
  if (ban) throw ban;
});
