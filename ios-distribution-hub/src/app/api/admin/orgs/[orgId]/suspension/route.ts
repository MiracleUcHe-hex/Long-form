import { route } from "@/lib/api";
import { check } from "@/lib/errors";
import { suspensionSchema } from "@/lib/schemas";

export const POST = route({ access: "admin", body: suspensionSchema }, async ({ body, db, profile, params, ip }) => {
  const { error } = await db.rpc("admin_set_org_suspension", { p_admin: profile.id, p_org: params.orgId, p_suspend: body.suspend, p_reason: body.reason, p_ip: ip });
  check({ error });
});
