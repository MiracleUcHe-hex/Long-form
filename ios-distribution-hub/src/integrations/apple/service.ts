import { open } from "node:fs/promises";
import type { Enums } from "@/lib/database.types";
import { decryptSecret } from "@/lib/crypto";
import { env } from "@/lib/env";
import { must } from "@/lib/errors";
import type { Db } from "@/lib/supabase/service";
import { AppleApiError, AppleClient, type AppleCredentials, type Resource } from "./client";
import { fromBetaState, fromVersionState, type AppleStatus } from "./status";

export const createAppleClient = (credentials: AppleCredentials) => new AppleClient(credentials, env().APPLE_API_URL);

export async function appleClientFor(db: Db, orgId: string): Promise<AppleClient> {
  const { data } = await db
    .from("apple_integrations")
    .select("key_id, issuer_id, apple_integration_credentials(encrypted_private_key)")
    .eq("organization_id", orgId)
    .maybeSingle();
  const encrypted = data?.apple_integration_credentials?.encrypted_private_key;
  if (!data?.key_id || !data.issuer_id || !encrypted) {
    throw new AppleApiError(401, "App Store Connect is not connected.");
  }
  return createAppleClient({ keyId: data.key_id, issuerId: data.issuer_id, privateKey: decryptSecret(encrypted, orgId) });
}

/** What this key may read. Apple does not expose a key's role, so each area is simply tried. */
export async function probeCapabilities(client: AppleClient) {
  const apps = await client.get<Resource[]>("/v1/apps", { limit: "1" }); // proves the key works
  const allowed = async (path: string) => {
    try {
      await client.get(path, { limit: "1" });
      return true;
    } catch (error) {
      if (error instanceof AppleApiError && (error.status === 403 || error.status === 404)) return false;
      throw error;
    }
  };
  const [builds, users] = await Promise.all([allowed("/v1/builds"), allowed("/v1/users")]);
  return { capabilities: { apps: true, builds, users }, appCount: apps.meta?.paging?.total ?? apps.data.length };
}

type BundleRef = { bundleId: string; version: string; build: string };

export async function findAppleApp(client: AppleClient, bundleId: string): Promise<string | null> {
  // Apple's bundleId filter can match prefixes, so confirm the exact identifier.
  const { data } = await client.get<Resource<{ bundleId: string }>[]>("/v1/apps", { "filter[bundleId]": bundleId, "fields[apps]": "bundleId" });
  return data.find((app) => app.attributes?.bundleId === bundleId)?.id ?? null;
}

/** Apple's status for exactly this version and build, or null when Apple has nothing to say about it. */
export async function fetchAppleStatus(
  client: AppleClient, appId: string, ref: BundleRef, method: Enums<"distribution_method">,
): Promise<(AppleStatus & { state: string }) | null> {
  if (method === "testflight") {
    const { data, included } = await client.get<Resource[]>("/v1/builds", {
      "filter[app]": appId, "filter[version]": ref.build, "filter[preReleaseVersion.version]": ref.version,
      "filter[preReleaseVersion.platform]": "IOS", include: "buildBetaDetail",
    });
    const detail = included?.find((r) => r.type === "buildBetaDetails" && r.id === data[0]?.relationships?.buildBetaDetail?.data?.id);
    const state = detail?.attributes?.externalBuildState as string | undefined;
    const mapped = state && fromBetaState(state);
    return mapped ? { ...mapped, state } : null;
  }
  const { data, included } = await client.get<Resource<{ appVersionState?: string; versionString?: string }>[]>(
    `/v1/apps/${encodeURIComponent(appId)}/appStoreVersions`,
    { "filter[versionString]": ref.version, "filter[platform]": "IOS", include: "build" },
  );
  for (const version of data) {
    // A version's status only applies to our release if Apple has the same build attached.
    const build = included?.find((r) => r.type === "builds" && r.id === version.relationships?.build?.data?.id);
    if (build?.attributes?.version !== ref.build) continue;
    const state = version.attributes?.appVersionState;
    const mapped = state && fromVersionState(state);
    if (mapped) return { ...mapped, state };
  }
  return null;
}

/** Refreshes every open release of an organization from App Store Connect. */
export async function syncOrganization(db: Db, orgId: string): Promise<{ checked: number; updated: number }> {
  try {
    const client = await appleClientFor(db, orgId);
    const { capabilities, appCount } = await probeCapabilities(client);
    const records = must(await db
      .from("distribution_records")
      .select("id, method, status, apple_build_upload_id, application_id, applications!inner(bundle_identifier, apple_app_id), app_versions!distribution_records_version_fkey!inner(version, build_number)")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(200));

    const appIds = new Map<string, string | null>();
    let updated = 0;
    for (const record of records) {
      const { bundle_identifier: bundleId, apple_app_id: knownId } = record.applications;
      if (!appIds.has(bundleId)) {
        const id = await findAppleApp(client, bundleId);
        appIds.set(bundleId, id);
        if (id !== knownId) must(await db.from("applications").update({ apple_app_id: id }).eq("id", record.application_id).select("id"));
      }
      const appId = appIds.get(bundleId);
      if (!appId) continue;

      if (record.apple_build_upload_id && (await checkBuildUpload(db, client, record.id, record.apple_build_upload_id))) {
        updated++;
        continue;
      }
      const ref = { bundleId, version: record.app_versions.version, build: record.app_versions.build_number };
      const found = await fetchAppleStatus(client, appId, ref, record.method);
      if (!found) continue;
      const changed = must(await db.rpc("set_distribution_status", {
        p_record: record.id, p_status: found.status, p_source: "apple", p_apple_state: found.state, p_message: found.message,
        p_error: found.status === "rejected" || found.status === "failed" ? found.message : undefined,
        p_release_date: found.status === "available" ? new Date().toISOString() : undefined,
      }));
      if (changed) updated++;
    }
    must(await db.from("apple_integrations").update({
      status: "connected", last_error: null, last_synced_at: new Date().toISOString(), capabilities, app_count: appCount,
    }).eq("organization_id", orgId).select("id"));
    return { checked: records.length, updated };
  } catch (error) {
    if (error instanceof AppleApiError) {
      await db.from("apple_integrations")
        .update({ last_error: error.message, ...(error.retryable ? {} : { status: "error" as const }) })
        .eq("organization_id", orgId);
    }
    throw error;
  }
}

/** Surfaces processing failures of a build we delivered. Returns true when the release was failed. */
async function checkBuildUpload(db: Db, client: AppleClient, recordId: string, uploadId: string): Promise<boolean> {
  type State = { state?: { state?: string; errors?: { description?: string; code?: string }[] } };
  const { data } = await client.get<Resource<State>>(`/v1/buildUploads/${encodeURIComponent(uploadId)}`);
  if (data.attributes?.state?.state !== "FAILED") return false;
  const reasons = data.attributes.state.errors?.map((e) => e.description ?? e.code).filter(Boolean).join(" ");
  // Clearing the delivery lets the team attach a corrected build or retry.
  must(await db.from("distribution_records").update({ apple_build_upload_id: null, delivered_at: null }).eq("id", recordId).select("id"));
  must(await db.rpc("set_distribution_status", {
    p_record: recordId, p_status: "failed", p_source: "apple", p_apple_state: "BUILD_UPLOAD_FAILED",
    p_error: `Apple could not process the build. ${reasons ?? ""}`.trim().slice(0, 1000),
  }));
  return true;
}

interface UploadOperation {
  method: string;
  url: string;
  length: number;
  offset: number;
  requestHeaders?: { name: string; value: string }[];
}

/** Delivers an already-signed IPA to the organization's own App Store Connect account (Build Uploads API). */
export async function deliverBuild(
  client: AppleClient, file: { path: string; size: number; name: string }, ref: BundleRef,
): Promise<string> {
  const appId = await findAppleApp(client, ref.bundleId);
  if (!appId) {
    throw new AppleApiError(404, `No app with the bundle identifier ${ref.bundleId} exists in your App Store Connect account. Create the app record there first.`);
  }
  const upload = await client.post<Resource>("/v1/buildUploads", {
    type: "buildUploads",
    attributes: { cfBundleShortVersionString: ref.version, cfBundleVersion: ref.build, platform: "IOS" },
    relationships: { app: { data: { type: "apps", id: appId } } },
  });
  const reservation = await client.post<Resource<{ uploadOperations?: UploadOperation[] }>>("/v1/buildUploadFiles", {
    type: "buildUploadFiles",
    attributes: { assetType: "ASSET", fileName: file.name, fileSize: file.size, uti: "com.apple.ipa" },
    relationships: { buildUpload: { data: { type: "buildUploads", id: upload.data.id } } },
  });
  const operations = reservation.data.attributes?.uploadOperations ?? [];
  if (operations.length === 0) throw new AppleApiError(0, "Apple did not return upload instructions.");

  const handle = await open(file.path);
  try {
    for (const op of operations) {
      if (new URL(op.url).protocol !== "https:" && env().APPLE_API_URL.startsWith("https:")) {
        throw new AppleApiError(400, "Apple returned an insecure upload address.");
      }
      const part = Buffer.alloc(op.length);
      await handle.read(part, 0, op.length, op.offset);
      const response = await fetch(op.url, {
        method: op.method,
        headers: Object.fromEntries((op.requestHeaders ?? []).map((h) => [h.name, h.value])),
        body: part,
        signal: AbortSignal.timeout(10 * 60_000),
      }).catch(() => null);
      if (!response?.ok) throw new AppleApiError(0, "The transfer to Apple was interrupted.");
    }
  } finally {
    await handle.close();
  }
  await client.patch(`/v1/buildUploadFiles/${encodeURIComponent(reservation.data.id)}`, {
    type: "buildUploadFiles", id: reservation.data.id, attributes: { uploaded: true },
  });
  return upload.data.id;
}
