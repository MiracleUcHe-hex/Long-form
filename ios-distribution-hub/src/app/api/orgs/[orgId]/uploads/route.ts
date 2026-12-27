import { route } from "@/lib/api";
import { env } from "@/lib/env";
import { must } from "@/lib/errors";
import { uploadSchema } from "@/lib/schemas";

/**
 * Reserves an upload and returns a one-time token for sending the bytes straight to private
 * storage (resumable, TUS). The file never passes through the web server.
 */
export const POST = route(
  { access: "org", permission: "apps.upload", body: uploadSchema, limit: { name: "upload", max: 60, windowSeconds: 3600 } },
  async ({ body, db, org, profile }) => {
    const upload = must(await db.rpc("create_ipa_upload", {
      p_org: org.id, p_actor: profile.id, p_file_name: body.file_name, p_file_size: body.file_size,
      p_server_max: env().MAX_IPA_SIZE_MB * 1024 * 1024,
      p_application: body.application_id ?? undefined, p_record: body.distribution_record_id ?? undefined,
    }));
    const { data, error } = await db.storage.from("ipa-files").createSignedUploadUrl(upload.storage_path);
    if (error) throw error;
    return {
      id: upload.id, bucket: "ipa-files", path: upload.storage_path, token: data.token,
      endpoint: `${env().SUPABASE_URL}/storage/v1/upload/resumable/sign`,
    };
  },
);

export const GET = route({ access: "org" }, async ({ db, org }) => ({
  uploads: must(await db.from("ipa_uploads")
    .select("id, file_name, file_size, status, error_message, created_at, completed_at, application_id, app_version_id, applications(name), app_versions(version, build_number), profiles(full_name, email)")
    .eq("organization_id", org.id).order("created_at", { ascending: false }).limit(50)),
}));
