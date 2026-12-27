import { route } from "@/lib/api";
import { ApiError, must, notFound } from "@/lib/errors";

/** Queues delivery of the attached, already-signed build to the organization's own Apple account. */
export const POST = route({ access: "org", permission: "distribution.manage" }, async ({ db, org, profile, params }) => {
  const { data: record } = await db.from("distribution_records")
    .select("id, app_versions!distribution_records_version_fkey(signing)").eq("id", params.recordId).eq("organization_id", org.id).maybeSingle();
  if (!record) throw notFound("Release");
  const signing = record.app_versions?.signing as { type?: string; team_id?: string } | undefined;
  if (signing && signing.type !== "app_store") {
    throw new ApiError(409, "WRONG_SIGNING", "This build is not signed for App Store Connect. In Xcode, export it with your own team using the App Store Connect option, then upload it again.");
  }
  const { data: integration } = await db.from("apple_integrations").select("team_id").eq("organization_id", org.id).maybeSingle();
  if (signing && integration?.team_id && signing.team_id !== integration.team_id) {
    throw new ApiError(409, "TEAM_MISMATCH", `This build was signed by team ${signing.team_id ?? "unknown"}, but your connected account is team ${integration.team_id}. You can only deliver apps signed by your own team.`);
  }
  return { job_id: must(await db.rpc("queue_build_delivery", { p_org: org.id, p_record: record.id, p_actor: profile.id })) };
});
