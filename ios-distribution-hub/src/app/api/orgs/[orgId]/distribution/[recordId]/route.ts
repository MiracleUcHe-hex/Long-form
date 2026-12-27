import { audit, route } from "@/lib/api";
import { ApiError, check, must, notFound } from "@/lib/errors";
import { releaseUpdateSchema } from "@/lib/schemas";

export const PATCH = route({ access: "org", permission: "distribution.manage", body: releaseUpdateSchema }, async (ctx) => {
  const { body: { app_version_id, ...details }, db, org, profile, params } = ctx;
  if (Object.keys(details).length > 0) {
    const [row] = must(await db.from("distribution_records").update(details).eq("id", params.recordId).eq("organization_id", org.id).select("id"));
    if (!row) throw notFound("Release");
  }
  if (app_version_id) {
    const { error } = await db.rpc("attach_version", { p_org: org.id, p_record: params.recordId, p_version: app_version_id, p_actor: profile.id, p_source: "user" });
    check({ error });
  }
  await audit(ctx, "distribution.updated", "distribution_record", params.recordId);
});

/** Only releases that never reached Apple can be deleted; the rest are history. */
export const DELETE = route({ access: "org", permission: "distribution.manage" }, async (ctx) => {
  const { db, org, params } = ctx;
  const [row] = must(await db.from("distribution_records").delete().eq("id", params.recordId).eq("organization_id", org.id)
    .in("status", ["draft", "ready_for_submission", "failed"]).is("delivered_at", null).is("apple_confirmed_at", null).select("id"));
  if (!row) {
    const { data: exists } = await db.from("distribution_records").select("id").eq("id", params.recordId).eq("organization_id", org.id).maybeSingle();
    if (!exists) throw notFound("Release");
    throw new ApiError(409, "RELEASE_LOCKED", "This release has a history with Apple and cannot be deleted.");
  }
  await audit(ctx, "distribution.deleted", "distribution_record", params.recordId);
});
