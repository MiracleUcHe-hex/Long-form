import { route } from "@/lib/api";
import { must } from "@/lib/errors";
import { releaseSchema } from "@/lib/schemas";

export const POST = route({ access: "org", permission: "distribution.manage", body: releaseSchema }, async ({ body, db, org, profile }) => ({
  id: must(await db.rpc("create_distribution_record", {
    p_org: org.id, p_actor: profile.id, p_application: body.application_id, p_version: body.app_version_id as string, p_method: body.method,
    p_notes: body.notes as string, p_recipient_name: body.recipient_name as string, p_recipient_abm_id: body.recipient_abm_id as string,
  })),
}));
