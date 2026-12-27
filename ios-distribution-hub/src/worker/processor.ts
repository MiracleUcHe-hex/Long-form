import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { AppleApiError } from "@/integrations/apple/client";
import { appleClientFor, deliverBuild, syncOrganization } from "@/integrations/apple/service";
import { IpaValidationError } from "@/ipa/errors";
import type { Json, Tables } from "@/lib/database.types";
import { ApiError, must } from "@/lib/errors";
import type { Db } from "@/lib/supabase/service";
import { inspectInSandbox } from "./sandbox";

type Job = Tables<"processing_jobs">;

/** Claims and runs one job. Returns false when the queue is empty. */
export async function processNextJob(db: Db, workerId: string): Promise<boolean> {
  const [job] = must(await db.rpc("claim_job", { p_worker: workerId }));
  if (!job) return false;
  const started = Date.now();
  try {
    if (job.type === "ipa_validation") await validateIpa(db, job);
    else if (job.type === "apple_sync") await finish(db, job, () => syncOrganization(db, job.organization_id));
    else await finish(db, job, () => deliver(db, job));
    log("job succeeded", job, started);
  } catch (error) {
    await handleFailure(db, job, error);
    log("job failed", job, started, error);
  }
  return true;
}

async function finish(db: Db, job: Job, work: () => Promise<unknown>) {
  await work();
  const { error } = await db.rpc("finish_job", { p_job: job.id });
  if (error) throw new Error(error.message);
}

async function handleFailure(db: Db, job: Job, error: unknown) {
  // Verdicts about the file or account are final. Anything unexpected is retried with backoff.
  const verdict = error instanceof IpaValidationError || error instanceof ApiError || (error instanceof AppleApiError && !error.retryable);
  const code = error instanceof AppleApiError ? "APPLE_API" : verdict ? (error as ApiError).code : "INTERNAL";
  const message = verdict || error instanceof AppleApiError ? (error as Error).message : "Processing failed unexpectedly.";
  const final = must(await db.rpc("fail_job", { p_job: job.id, p_code: code, p_error: message, p_retryable: !verdict }) as { data: boolean; error: null });
  // A rejected file is deleted at once; after an internal error it is kept so an admin can retry.
  if (final && verdict && job.ipa_upload_id) {
    const { data: upload } = await db.from("ipa_uploads").select("storage_path").eq("id", job.ipa_upload_id).single();
    if (upload) await removeFile(db, job.ipa_upload_id, upload.storage_path);
  }
}

async function validateIpa(db: Db, job: Job) {
  const upload = must(await db.from("ipa_uploads").select("*").eq("id", job.ipa_upload_id!).single());
  await withDownload(db, upload.storage_path, async (path, size, sha256) => {
    if (size !== upload.file_size) {
      throw new IpaValidationError("SIZE_MISMATCH", "The stored file does not match the file you selected. Upload it again.");
    }
    const { metadata, icon } = await inspectInSandbox(path);
    let iconPath: string | null = null;
    if (icon) {
      iconPath = `${upload.organization_id}/${upload.id}.png`;
      const { error } = await db.storage.from("app-icons").upload(iconPath, icon, { contentType: "image/png", upsert: true });
      if (error) throw error;
    }
    const meta = { ...metadata, icon_path: iconPath, file_size: size, sha256 };
    must(await db.rpc("complete_ipa_processing", { p_job: job.id, p_meta: meta as unknown as Json }));
  });
}

async function deliver(db: Db, job: Job) {
  const record = must(await db.from("distribution_records")
    .select("id, applications!inner(bundle_identifier), app_versions!distribution_records_version_fkey!inner(version, build_number, storage_path, sha256)")
    .eq("id", job.distribution_record_id!).eq("organization_id", job.organization_id).single());
  const client = await appleClientFor(db, job.organization_id);
  const { version, build_number: build, storage_path, sha256: validated } = record.app_versions;
  await withDownload(db, storage_path, async (path, size, sha256) => {
    if (sha256 !== validated) throw new IpaValidationError("CHECKSUM_MISMATCH", "The stored build no longer matches the file that was validated. Upload it again.");
    const uploadId = await deliverBuild(client, { path, size, name: "app.ipa" }, { bundleId: record.applications.bundle_identifier, version, build });
    must(await db.from("distribution_records").update({ apple_build_upload_id: uploadId, delivered_at: new Date().toISOString() }).eq("id", record.id).select("id"));
    must(await db.from("distribution_events").insert({
      organization_id: job.organization_id, distribution_record_id: record.id, to_status: "ready_for_submission",
      source: "system", message: `Build ${version} (${build}) delivered to App Store Connect. Apple is processing it.`, actor_id: job.created_by,
    }).select("id"));
    must(await db.from("audit_logs").insert({
      organization_id: job.organization_id, actor_id: job.created_by, action: "distribution.delivered", target_type: "distribution_record", target_id: record.id,
    }).select("id"));
  });
}

/** Streams a stored file to a private temp directory, hashing it on the way, and always cleans up. */
async function withDownload(db: Db, storagePath: string, run: (path: string, size: number, sha256: string) => Promise<void>) {
  const { data, error } = await db.storage.from("ipa-files").createSignedUrl(storagePath, 600);
  if (error) throw error;
  const response = await fetch(data.signedUrl);
  if (!response.ok || !response.body) throw new Error(`Storage returned HTTP ${response.status}`);
  const dir = await mkdtemp(join(tmpdir(), "idh-"));
  try {
    const path = join(dir, "app.ipa");
    await pipeline(Readable.fromWeb(response.body as never), createWriteStream(path, { mode: 0o600 }));
    const hash = createHash("sha256");
    let size = 0;
    for await (const chunk of createReadStream(path)) {
      hash.update(chunk as Buffer);
      size += (chunk as Buffer).length;
    }
    await run(path, size, hash.digest("hex"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function removeFile(db: Db, uploadId: string, path: string) {
  const { error } = await db.storage.from("ipa-files").remove([path]);
  if (error) return console.error("could not remove rejected file", { uploadId, error: error.message });
  await db.from("ipa_uploads").update({ file_deleted_at: new Date().toISOString() }).eq("id", uploadId);
}

/** Periodic housekeeping: abandoned uploads, stale rate-limit rows and scheduled Apple syncs. */
export async function runMaintenance(db: Db, syncIntervalMinutes: number) {
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  const { data: stale } = await db.from("ipa_uploads").select("id, storage_path").eq("status", "pending").lt("created_at", dayAgo).limit(100);
  for (const upload of stale ?? []) {
    await removeFile(db, upload.id, upload.storage_path);
    await db.from("ipa_uploads").update({ status: "cancelled" }).eq("id", upload.id).eq("status", "pending");
  }
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const { data: failed } = await db.from("ipa_uploads").select("id, storage_path").eq("status", "failed")
    .is("file_deleted_at", null).lt("created_at", weekAgo).limit(100);
  for (const upload of failed ?? []) await removeFile(db, upload.id, upload.storage_path);
  await db.from("rate_limits").delete().lt("window_start", dayAgo);

  const due = new Date(Date.now() - syncIntervalMinutes * 60_000).toISOString();
  const { data: integrations } = await db.from("apple_integrations").select("organization_id")
    .eq("status", "connected").or(`last_synced_at.is.null,last_synced_at.lt.${due}`).limit(100);
  for (const { organization_id } of integrations ?? []) {
    await db.from("processing_jobs").insert({ organization_id, type: "apple_sync" }); // unique index: at most one queued
  }
}

function log(message: string, job: Job, started: number, error?: unknown) {
  console.log(JSON.stringify({
    time: new Date().toISOString(), message, job: job.id, type: job.type, attempt: job.attempts, ms: Date.now() - started,
    ...(error ? { error: error instanceof Error ? `${error.name}: ${error.message}` : JSON.stringify(error) } : {}),
  }));
}
