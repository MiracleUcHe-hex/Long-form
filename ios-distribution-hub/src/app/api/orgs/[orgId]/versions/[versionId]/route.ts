import { NextResponse } from "next/server";
import { audit, route } from "@/lib/api";
import { must, notFound } from "@/lib/errors";

/** Downloads a build through a signed URL that is valid for one minute. */
export const GET = route(
  { access: "org", permission: "apps.download", limit: { name: "download", max: 60, windowSeconds: 3600 } },
  async (ctx) => {
    const { db, org, params } = ctx;
    const { data: version } = await db.from("app_versions")
      .select("id, version, build_number, storage_path, applications!app_versions_application_fkey!inner(name)")
      .eq("id", params.versionId).eq("organization_id", org.id).maybeSingle();
    if (!version) throw notFound("Version");
    const name = `${version.applications.name}-${version.version}-${version.build_number}.ipa`.replace(/[^\w.-]+/g, "_");
    const { data, error } = await db.storage.from("ipa-files").createSignedUrl(version.storage_path, 60, { download: name });
    if (error) throw error;
    await audit(ctx, "version.downloaded", "app_version", version.id, { version: version.version, build_number: version.build_number });
    return NextResponse.redirect(data.signedUrl);
  },
);

export const DELETE = route({ access: "org", permission: "apps.manage" }, async ({ db, org, profile, params }) => {
  const path = must(await db.rpc("delete_app_version", { p_org: org.id, p_version: params.versionId, p_actor: profile.id }));
  await db.storage.from("ipa-files").remove([path]);
});
