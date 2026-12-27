import { createPrivateKey } from "node:crypto";
import { SignJWT } from "jose";

export interface AppleCredentials {
  keyId: string;
  issuerId: string;
  privateKey: string;
}

export class AppleApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "AppleApiError";
  }
  get retryable() {
    return this.status === 0 || this.status === 429 || this.status >= 500;
  }
}

export interface Resource<A = Record<string, unknown>> {
  type: string;
  id: string;
  attributes?: A;
  relationships?: Record<string, { data?: { type: string; id: string } | null }>;
}
export interface Document<T> {
  data: T;
  included?: Resource[];
  meta?: { paging?: { total?: number } };
}

/** Throws a readable message if the text is not the EC P-256 key Apple issues. */
export function assertApplePrivateKey(pem: string) {
  let key;
  try {
    key = createPrivateKey(pem);
  } catch {
    throw new Error("This is not a valid .p8 private key.");
  }
  if (key.asymmetricKeyType !== "ec" || key.asymmetricKeyDetails?.namedCurve !== "prime256v1") {
    throw new Error("App Store Connect keys are EC P-256 keys. Upload the .p8 file Apple gave you.");
  }
}

/** Minimal App Store Connect API client, acting only as the organization that owns the key. */
export class AppleClient {
  private token?: { value: string; expires: number };
  constructor(
    private readonly credentials: AppleCredentials,
    private readonly baseUrl: string,
  ) {}

  get<T>(path: string, query: Record<string, string> = {}) {
    const qs = new URLSearchParams(query).toString();
    return this.request<Document<T>>("GET", path + (qs ? `?${qs}` : ""));
  }
  post<T>(path: string, data: object) {
    return this.request<Document<T>>("POST", path, { data });
  }
  patch<T>(path: string, data: object) {
    return this.request<Document<T>>("PATCH", path, { data });
  }

  private async bearer() {
    const now = Math.floor(Date.now() / 1000);
    if (!this.token || this.token.expires - 60 < now) {
      const expires = now + 15 * 60; // Apple refuses tokens that live longer than 20 minutes.
      const value = await new SignJWT({})
        .setProtectedHeader({ alg: "ES256", kid: this.credentials.keyId, typ: "JWT" })
        .setIssuer(this.credentials.issuerId)
        .setIssuedAt(now)
        .setExpirationTime(expires)
        .setAudience("appstoreconnect-v1")
        .sign(createPrivateKey(this.credentials.privateKey));
      this.token = { value, expires };
    }
    return this.token.value;
  }

  private async request<T>(method: string, path: string, body?: object): Promise<T> {
    let response: Response;
    try {
      response = await fetch(this.baseUrl + path, {
        method,
        headers: { Authorization: `Bearer ${await this.bearer()}`, ...(body && { "Content-Type": "application/json" }) },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
        redirect: "error",
        cache: "no-store",
      });
    } catch {
      throw new AppleApiError(0, "App Store Connect could not be reached.");
    }
    if (!response.ok) throw new AppleApiError(response.status, await describe(response));
    return (await response.json()) as T;
  }
}

async function describe(response: Response): Promise<string> {
  if (response.status === 401) return "Apple rejected the API key. Check the issuer ID, key ID and .p8 file, and that the key has not been revoked.";
  if (response.status === 429) return "Apple's API rate limit was reached. The request will be retried.";
  const body = (await response.json().catch(() => null)) as { errors?: { title?: string; detail?: string }[] } | null;
  const first = body?.errors?.[0];
  return (first?.detail ?? first?.title ?? `App Store Connect returned HTTP ${response.status}.`).slice(0, 500);
}
