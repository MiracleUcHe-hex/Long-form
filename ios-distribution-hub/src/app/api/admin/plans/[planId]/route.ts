import { route } from "@/lib/api";
import { must } from "@/lib/errors";
import { planSchema } from "@/lib/schemas";

export const PUT = route({ access: "admin", body: planSchema }, async ({ body, db, profile, params, ip }) => {
  must(await db.rpc("admin_save_plan", { p_admin: profile.id, p_plan: params.planId, p_data: body, p_ip: ip }));
});
