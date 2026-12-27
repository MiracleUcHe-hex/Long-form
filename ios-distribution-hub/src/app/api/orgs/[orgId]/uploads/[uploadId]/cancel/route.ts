import { route } from "@/lib/api";
import { must } from "@/lib/errors";

export const POST = route({ access: "org", permission: "apps.upload" }, async ({ db, org, params }) => {
  const [upload] = must(await db.from("ipa_uploads").update({ status: "cancelled", file_deleted_at: new Date().toISOString() })
    .eq("id", params.uploadId).eq("organization_id", org.id).eq("status", "pending").select("storage_path"));
  if (upload) await db.storage.from("ipa-files").remove([upload.storage_path]);
});
