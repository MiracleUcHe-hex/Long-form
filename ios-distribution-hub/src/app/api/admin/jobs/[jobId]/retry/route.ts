import { route } from "@/lib/api";
import { check } from "@/lib/errors";

export const POST = route({ access: "admin" }, async ({ db, profile, params, ip }) => {
  check(await db.rpc("admin_retry_job", { p_admin: profile.id, p_job: params.jobId, p_ip: ip }));
});
