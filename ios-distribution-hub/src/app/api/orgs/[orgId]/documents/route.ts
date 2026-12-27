import { randomUUID } from "node:crypto";
import { audit, route } from "@/lib/api";
import { ApiError, forbidden, must } from "@/lib/errors";

const MAX_BYTES = 4 * 1024 * 1024; // Vercel functions accept bodies up to 4.5 MB
const TYPES: [string, string, number[]][] = [
  ["application/pdf", "pdf", [0x25, 0x50, 0x44, 0x46]],
  ["image/png", "png", [0x89, 0x50, 0x4e, 0x47]],
  ["image/jpeg", "jpg", [0xff, 0xd8, 0xff]],
];

export const POST = route({ access: "org", limit: { name: "document", max: 20, windowSeconds: 3600 } }, async (ctx) => {
  const { req, db, org, member, profile } = ctx;
  if (member.role !== "owner") throw forbidden("Only an owner can add verification documents.");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES + 10_000) throw new ApiError(413, "FILE_TOO_LARGE", "Documents can be up to 4 MB.");
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File) || file.size === 0) throw new ApiError(422, "NO_FILE", "Choose a document to upload.");
  if (file.size > MAX_BYTES) throw new ApiError(413, "FILE_TOO_LARGE", "Documents can be up to 4 MB.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = TYPES.find(([, , magic]) => magic.every((b, i) => bytes[i] === b)); // content decides, not the name
  if (!type) throw new ApiError(422, "UNSUPPORTED_FILE", "Upload a PDF, PNG or JPEG file.");
  const { count } = await db.from("organization_documents").select("id", { count: "exact", head: true }).eq("organization_id", org.id);
  if ((count ?? 0) >= 10) throw new ApiError(409, "TOO_MANY", "Remove a document before adding another.");

  const path = `${org.id}/${randomUUID()}.${type[1]}`;
  const { error } = await db.storage.from("org-documents").upload(path, bytes, { contentType: type[0] });
  if (error) throw error;
  const doc = must(await db.from("organization_documents").insert({
    organization_id: org.id, file_name: file.name.slice(0, 200), content_type: type[0], size_bytes: file.size, storage_path: path, uploaded_by: profile.id,
  }).select("id").single());
  await audit(ctx, "document.uploaded", "organization_document", doc.id, { file_name: file.name.slice(0, 200) });
  return { id: doc.id };
});
