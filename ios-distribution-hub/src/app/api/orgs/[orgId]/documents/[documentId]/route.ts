import { NextResponse } from "next/server";
import { audit, route } from "@/lib/api";
import { ApiError, forbidden, must, notFound } from "@/lib/errors";

export const GET = route({ access: "org" }, async ({ db, org, member, params }) => {
  if (member.role !== "owner") throw forbidden();
  const { data: doc } = await db.from("organization_documents").select("*").eq("id", params.documentId).eq("organization_id", org.id).maybeSingle();
  if (!doc) throw notFound("Document");
  const { data, error } = await db.storage.from("org-documents").createSignedUrl(doc.storage_path, 60, { download: doc.file_name });
  if (error) throw error;
  return NextResponse.redirect(data.signedUrl);
});

export const DELETE = route({ access: "org" }, async (ctx) => {
  const { db, org, member, params } = ctx;
  if (member.role !== "owner") throw forbidden();
  if (org.verification_status === "pending") throw new ApiError(409, "IN_REVIEW", "Documents cannot be removed while a review is pending.");
  const [doc] = must(await db.from("organization_documents").delete().eq("id", params.documentId).eq("organization_id", org.id).select("*"));
  if (!doc) throw notFound("Document");
  await db.storage.from("org-documents").remove([doc.storage_path]);
  await audit(ctx, "document.deleted", "organization_document", doc.id, { file_name: doc.file_name });
});
