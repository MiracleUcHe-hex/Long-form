import { route } from "@/lib/api";
import { ApiError, must } from "@/lib/errors";

export const POST = route({ access: "org", limit: { name: "apple-sync", max: 20, windowSeconds: 3600 } }, async ({ db, org, profile }) => {
  const { data } = await db.from("apple_integrations").select("status").eq("organization_id", org.id).maybeSingle();
  if (!data || data.status === "disconnected") throw new ApiError(409, "NOT_CONNECTED", "Connect App Store Connect first.");
  const { error } = await db.from("processing_jobs").insert({ organization_id: org.id, type: "apple_sync", created_by: profile.id });
  if (error && error.code !== "23505") must({ data: null, error }); // 23505: a sync is already queued
});
