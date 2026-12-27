import { AppleApiError, assertApplePrivateKey } from "@/integrations/apple/client";
import { createAppleClient, probeCapabilities } from "@/integrations/apple/service";
import { audit, route } from "@/lib/api";
import { encryptSecret } from "@/lib/crypto";
import { ApiError, must } from "@/lib/errors";
import { appleConnectSchema } from "@/lib/schemas";

/** Verifies the organization's own API key with Apple, then stores it encrypted. It is never returned. */
export const PUT = route(
  { access: "org", permission: "integrations.manage", body: appleConnectSchema, limit: { name: "apple-connect", max: 10, windowSeconds: 3600 } },
  async (ctx) => {
    const { body, db, org, profile } = ctx;
    try {
      assertApplePrivateKey(body.private_key);
    } catch (error) {
      throw new ApiError(422, "INVALID_KEY", (error as Error).message, { private_key: (error as Error).message });
    }
    const client = createAppleClient({ keyId: body.key_id, issuerId: body.issuer_id, privateKey: body.private_key });
    const { capabilities, appCount } = await probeCapabilities(client).catch((error) => {
      if (error instanceof AppleApiError) throw new ApiError(error.retryable ? 502 : 422, "APPLE_REJECTED", error.message);
      throw error;
    });
    const integration = must(await db.from("apple_integrations").upsert({
      organization_id: org.id, status: "connected", key_id: body.key_id, issuer_id: body.issuer_id, team_id: body.team_id,
      capabilities, app_count: appCount, last_error: null, connected_by: profile.id, connected_at: new Date().toISOString(),
    }, { onConflict: "organization_id" }).select("id").single());
    must(await db.from("apple_integration_credentials").upsert({
      integration_id: integration.id, organization_id: org.id, encrypted_private_key: encryptSecret(body.private_key, org.id),
    }).select("integration_id"));
    await audit(ctx, "integration.connected", "apple_integration", integration.id, { key_id: body.key_id });
  },
);

export const DELETE = route({ access: "org", permission: "integrations.manage" }, async (ctx) => {
  const { db, org } = ctx;
  must(await db.from("apple_integration_credentials").delete().eq("organization_id", org.id).select("integration_id"));
  const [row] = must(await db.from("apple_integrations").update({
    status: "disconnected", key_id: null, issuer_id: null, capabilities: {}, app_count: null, last_error: null, connected_at: null,
  }).eq("organization_id", org.id).select("id"));
  if (row) await audit(ctx, "integration.disconnected", "apple_integration", row.id);
});
