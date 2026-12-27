import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { check, notFound } from "@/lib/errors";

export const GET = route({ access: "admin" }, async ({ db, profile, params, ip }) => {
  const { data: doc } = await db.from("organization_documents").select("*").eq("id", params.documentId).maybeSingle();
  if (!doc) throw notFound("Document");
  check(await db.rpc("write_audit", {
    p_org: doc.organization_id, p_actor: profile.id, p_action: "admin.document_viewed", p_target_type: "organization_document", p_target_id: doc.id, p_ip: ip, p_admin: true,
  }));
  const { data, error } = await db.storage.from("org-documents").createSignedUrl(doc.storage_path, 60, { download: doc.file_name });
  if (error) throw error;
  return NextResponse.redirect(data.signedUrl);
});
