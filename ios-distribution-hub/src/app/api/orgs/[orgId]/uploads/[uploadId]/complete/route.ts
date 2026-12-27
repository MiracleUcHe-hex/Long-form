import { route } from "@/lib/api";
import { ApiError, must, notFound } from "@/lib/errors";

/** Confirms that storage really holds what was announced, then queues validation. */
export const POST = route({ access: "org", permission: "apps.upload" }, async ({ db, org, profile, params }) => {
  const { data: upload } = await db.from("ipa_uploads").select("*").eq("id", params.uploadId).eq("organization_id", org.id).maybeSingle();
  if (!upload) throw notFound("Upload");
  if (upload.status !== "pending") throw new ApiError(409, "UPLOAD_STATE", "This upload is not waiting to be completed.");
  const { data: stored } = await db.storage.from("ipa-files").info(upload.storage_path);
  if (!stored) throw new ApiError(409, "NOT_UPLOADED", "The file has not finished uploading.");
  if (stored.size !== upload.file_size) {
    await db.storage.from("ipa-files").remove([upload.storage_path]);
    must(await db.from("ipa_uploads").update({
      status: "failed", error_code: "SIZE_MISMATCH", error_message: "The uploaded file was incomplete.", file_deleted_at: new Date().toISOString(),
    }).eq("id", upload.id).select("id"));
    throw new ApiError(422, "SIZE_MISMATCH", "The uploaded file was incomplete. Upload it again.");
  }
  must(await db.rpc("finish_ipa_upload", { p_upload: upload.id, p_actor: profile.id }));
});
