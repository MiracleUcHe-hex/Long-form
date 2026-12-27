import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { ApiError } from "@/lib/errors";

export interface PaystackTransaction {
  id: number;
  status: string;
  reference: string;
  amount: number;
  currency: string;
  channel: string | null;
  paid_at: string | null;
  gateway_response?: string;
  customer: { id: number; customer_code: string };
}
export interface PaystackSubscription {
  subscription_code: string;
  email_token: string;
  status: string;
  next_payment_date: string | null;
  plan: { plan_code: string };
  customer: { customer_code: string };
}

export const paystackConfigured = () => Boolean(env().PAYSTACK_SECRET_KEY);

async function call<T>(method: string, path: string, body?: object): Promise<T> {
  const key = env().PAYSTACK_SECRET_KEY;
  if (!key) throw new ApiError(503, "BILLING_UNAVAILABLE", "Online payments have not been set up on this platform yet.");
  const response = await fetch(env().PAYSTACK_API_URL + path, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  }).catch(() => null);
  const json = (await response?.json().catch(() => null)) as { status: boolean; message: string; data: T } | null;
  if (!response?.ok || !json?.status) {
    console.error("Paystack request failed", { method, path: path.split("?")[0], status: response?.status, message: json?.message });
    throw new ApiError(502, "PAYSTACK_ERROR", "Paystack could not complete the request. Try again shortly.");
  }
  return json.data;
}

export const paystack = {
  initialize: (input: { email: string; amount: number; currency: string; plan: string; reference: string; callback_url: string; metadata: object }) =>
    call<{ authorization_url: string }>("POST", "/transaction/initialize", input),
  verify: (reference: string) => call<PaystackTransaction>("GET", `/transaction/verify/${encodeURIComponent(reference)}`),
  subscriptions: (customerId: number) => call<PaystackSubscription[]>("GET", `/subscription?customer=${customerId}`),
  subscription: (code: string) => call<PaystackSubscription>("GET", `/subscription/${encodeURIComponent(code)}`),
  disable: (code: string, token: string) => call<unknown>("POST", "/subscription/disable", { code, token }),
};

/** Paystack signs the raw request body with HMAC-SHA512 using the secret key. */
export function validSignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature || !/^[0-9a-f]{128}$/i.test(signature)) return false;
  const expected = createHmac("sha512", secret).update(rawBody).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}
