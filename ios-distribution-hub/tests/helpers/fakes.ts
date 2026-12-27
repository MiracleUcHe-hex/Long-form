import { createHash, createHmac, createPublicKey, randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { jwtVerify } from "jose";

/** Stand-ins for App Store Connect and Paystack, controlled by tests through /__control. */
export interface AppleAccount {
  issuer: string;
  keyId: string;
  publicKey: string;
  apps: { id: string; bundleId: string }[];
  versions?: { appId: string; version: string; build: string; state: string }[];
  beta?: { appId: string; version: string; build: string; state: string }[];
  uploadState?: { state: string; errors?: { description: string }[] };
  delivered?: { sha256: string; attributes: Record<string, unknown> }[];
}

const read = async (req: IncomingMessage) => {
  const parts: Buffer[] = [];
  for await (const part of req) parts.push(part as Buffer);
  return Buffer.concat(parts);
};
const send = (res: ServerResponse, status: number, body: unknown) => {
  res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
};
async function listen(handler: (req: IncomingMessage, res: ServerResponse, url: URL) => Promise<void>): Promise<{ server: Server; url: string }> {
  const server = createServer((req, res) => {
    handler(req, res, new URL(req.url!, "http://fake")).catch((error) => send(res, 500, { message: String(error) }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { server, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}

export async function startFakeApple() {
  const accounts = new Map<string, AppleAccount>();
  const uploads = new Map<string, { issuer: string; attributes: Record<string, unknown>; parts: { offset: number; data: Buffer }[]; done?: boolean }>();
  const fake = await listen(async (req, res, url) => {
    const body = await read(req);
    if (url.pathname === "/__control") {
      if (req.method === "GET") return send(res, 200, accounts.get(url.searchParams.get("issuer")!) ?? null);
      const patch = JSON.parse(body.toString()) as AppleAccount;
      accounts.set(patch.issuer, { ...accounts.get(patch.issuer), ...patch });
      return send(res, 200, {});
    }
    const part = url.pathname.match(/^\/transfer\/([\w-]+)$/);
    if (part) {
      uploads.get(part[1])!.parts.push({ offset: Number(url.searchParams.get("offset")), data: body });
      return send(res, 200, {});
    }

    // Same rules as Apple: ES256, correct audience, at most 20 minutes, key known to the account.
    const token = req.headers.authorization?.replace("Bearer ", "") ?? "";
    const claims = JSON.parse(Buffer.from(token.split(".")[1] ?? "e30", "base64url").toString());
    const account = accounts.get(claims.iss);
    try {
      const { payload, protectedHeader } = await jwtVerify(token, createPublicKey(account!.publicKey), { algorithms: ["ES256"], audience: "appstoreconnect-v1" });
      if (protectedHeader.kid !== account!.keyId || payload.exp! - payload.iat! > 1200) throw new Error();
    } catch {
      return send(res, 401, { errors: [{ title: "NOT_AUTHORIZED" }] });
    }
    const me = account!;
    const q = (name: string) => url.searchParams.get(name);
    if (url.pathname === "/v1/apps") {
      const apps = me.apps.filter((a) => !q("filter[bundleId]") || a.bundleId.startsWith(q("filter[bundleId]")!));
      return send(res, 200, { data: apps.map((a) => ({ type: "apps", id: a.id, attributes: { bundleId: a.bundleId } })), meta: { paging: { total: me.apps.length } } });
    }
    if (url.pathname === "/v1/users") return send(res, 403, { errors: [{ title: "Forbidden" }] });
    if (url.pathname === "/v1/builds") {
      const found = me.beta?.find((b) => b.appId === q("filter[app]") && b.build === q("filter[version]") && b.version === q("filter[preReleaseVersion.version]"));
      return send(res, 200, found
        ? { data: [{ type: "builds", id: "b1", relationships: { buildBetaDetail: { data: { type: "buildBetaDetails", id: "d1" } } } }], included: [{ type: "buildBetaDetails", id: "d1", attributes: { externalBuildState: found.state } }] }
        : { data: [] });
    }
    const versions = url.pathname.match(/^\/v1\/apps\/([^/]+)\/appStoreVersions$/);
    if (versions) {
      const found = (me.versions ?? []).filter((v) => v.appId === versions[1] && v.version === q("filter[versionString]"));
      return send(res, 200, {
        data: found.map((v, i) => ({ type: "appStoreVersions", id: `v${i}`, attributes: { versionString: v.version, appVersionState: v.state }, relationships: { build: { data: { type: "builds", id: `b${i}` } } } })),
        included: found.map((v, i) => ({ type: "builds", id: `b${i}`, attributes: { version: v.build } })),
      });
    }
    if (url.pathname === "/v1/buildUploads") {
      const { data } = JSON.parse(body.toString());
      if (!me.apps.some((a) => a.id === data.relationships.app.data.id)) return send(res, 404, { errors: [{ detail: "No such app" }] });
      const id = randomUUID();
      uploads.set(id, { issuer: me.issuer, attributes: data.attributes, parts: [] });
      return send(res, 201, { data: { type: "buildUploads", id } });
    }
    if (url.pathname.startsWith("/v1/buildUploads/")) return send(res, 200, { data: { type: "buildUploads", id: "x", attributes: { state: me.uploadState ?? { state: "PROCESSING" } } } });
    if (url.pathname === "/v1/buildUploadFiles") {
      const { data } = JSON.parse(body.toString());
      const id = data.relationships.buildUpload.data.id as string;
      const size = data.attributes.fileSize as number;
      const half = Math.ceil(size / 2); // two parts, to exercise offsets
      return send(res, 201, { data: { type: "buildUploadFiles", id, attributes: { uploadOperations: [[0, half], [half, size - half]].map(([offset, length]) => ({
        method: "PUT", url: `${fake.url}/transfer/${id}?offset=${offset}`, offset, length, requestHeaders: [{ name: "Content-Type", value: "application/octet-stream" }],
      })) } } });
    }
    const commit = url.pathname.match(/^\/v1\/buildUploadFiles\/([\w-]+)$/);
    if (commit && req.method === "PATCH") {
      const upload = uploads.get(commit[1])!;
      const file = Buffer.concat(upload.parts.sort((a, b) => a.offset - b.offset).map((p) => p.data));
      me.delivered = [...(me.delivered ?? []), { sha256: createHash("sha256").update(file).digest("hex"), attributes: upload.attributes }];
      return send(res, 200, { data: { type: "buildUploadFiles", id: commit[1] } });
    }
    send(res, 404, { errors: [{ title: "Not found" }] });
  });
  return fake;
}

export const PAYSTACK_SECRET = "sk_test_fake_for_automated_tests";
export const sign = (raw: string) => createHmac("sha512", PAYSTACK_SECRET).update(raw).digest("hex");

export async function startFakePaystack() {
  interface Tx { id: number; status: string; reference: string; amount: number; currency: string; channel: string; paid_at: string | null; plan: string; customer: { id: number; customer_code: string } }
  interface Sub { subscription_code: string; email_token: string; status: string; next_payment_date: string; plan: { plan_code: string }; customer: { id: number; customer_code: string } }
  const transactions = new Map<string, Tx>();
  const subscriptions = new Map<string, Sub>();
  let next = Date.now(); // unique across runs: earlier subscriptions stay in the database
  return listen(async (req, res, url) => {
    const body = await read(req);
    const json = body.length ? JSON.parse(body.toString()) : {};
    const ok = (data: unknown) => send(res, 200, { status: true, message: "ok", data });
    if (url.pathname === "/__control") {
      const tx = transactions.get(json.reference)!;
      Object.assign(tx, { paid_at: new Date().toISOString() }, json);
      if (tx.status === "success") {
        const code = `SUB_${tx.id}`;
        subscriptions.set(code, { subscription_code: code, email_token: "tok", status: "active", next_payment_date: new Date(Date.now() + 30 * 86_400_000).toISOString(), plan: { plan_code: tx.plan }, customer: tx.customer });
      }
      return ok(tx);
    }
    if (req.headers.authorization !== `Bearer ${PAYSTACK_SECRET}`) return send(res, 401, { status: false, message: "Invalid key" });
    if (url.pathname === "/transaction/initialize") {
      const id = next++;
      transactions.set(json.reference, { id, status: "abandoned", reference: json.reference, amount: json.amount, currency: json.currency, channel: "card", paid_at: null, plan: json.plan, customer: { id, customer_code: `CUS_${id}` } });
      return ok({ authorization_url: `https://checkout.paystack.test/${json.reference}` });
    }
    const verify = url.pathname.match(/^\/transaction\/verify\/(.+)$/);
    if (verify) return transactions.has(verify[1]) ? ok(transactions.get(verify[1])) : send(res, 404, { status: false, message: "Not found" });
    if (url.pathname === "/subscription") return ok([...subscriptions.values()].filter((s) => s.customer.id === Number(url.searchParams.get("customer"))));
    if (url.pathname === "/subscription/disable") {
      subscriptions.get(json.code)!.status = "non-renewing";
      return ok(null);
    }
    const one = url.pathname.match(/^\/subscription\/(.+)$/);
    if (one && subscriptions.has(one[1])) return ok(subscriptions.get(one[1]));
    send(res, 404, { status: false, message: "Not found" });
  });
}
