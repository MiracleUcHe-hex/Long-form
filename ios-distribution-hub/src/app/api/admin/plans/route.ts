import { route } from "@/lib/api";
import { must } from "@/lib/errors";
import { planSchema } from "@/lib/schemas";

export const POST = route({ access: "admin", body: planSchema }, async ({ body, db, profile, ip }) => ({
  id: must(await db.rpc("admin_save_plan", { p_admin: profile.id, p_plan: null as unknown as string, p_data: body, p_ip: ip })),
}));
