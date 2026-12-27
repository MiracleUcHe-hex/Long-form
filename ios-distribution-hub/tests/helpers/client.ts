import { randomInt, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import * as tus from "tus-js-client";
import { inject } from "vitest";
import type { Database } from "@/lib/database.types";
import { buildIpa, type IpaOptions } from "./ipa";

const url = process.env.SUPABASE_URL!;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const db = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, options);
export const publicDb = () => createClient<Database>(url, process.env.SUPABASE_PUBLISHABLE_KEY!, options);
export const PASSWORD = "correct-horse-battery";

export interface Result<T = Record<string, never>> { status: number; body: T & { error?: { code: string; message: string; fields?: Record<string, string> } }; headers: Headers }

/** A browser as far as the server can tell: cookie jar, Origin header, its own IP address. */
export class Browser {
  private jar = new Map<string, string>();
  constructor(readonly ip = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`) {}

  async fetch(path: string, init: RequestInit = {}) {
    const response = await fetch(inject("appUrl") + path, {
      redirect: "manual", ...init,
      headers: { origin: inject("appUrl"), "x-real-ip": this.ip, cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join("; "), ...init.headers },
    });
    for (const line of response.headers.getSetCookie()) {
      const [pair, ...attributes] = line.split(";");
      const [name, value] = [pair.slice(0, pair.indexOf("=")), pair.slice(pair.indexOf("=") + 1)];
      if (!value || attributes.some((a) => /max-age=0\b/i.test(a))) this.jar.delete(name);
      else this.jar.set(name, value);
    }
    return response;
  }
  async call<T = Record<string, never>>(method: string, path: string, body?: unknown): Promise<Result<T>> {
    const response = await this.fetch(`/api${path}`, { method, ...(body !== undefined && { body: JSON.stringify(body), headers: { "content-type": "application/json" } }) });
    return { status: response.status, body: await response.json().catch(() => ({})), headers: response.headers };
  }
}

export interface User { id: string; email: string; name: string; browser: Browser }

export async function createUser({ admin = false, name = "Test Person" } = {}): Promise<User> {
  const email = `t-${randomUUID()}@example.test`;
  const { data, error } = await db.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: name } });
  if (error) throw error;
  if (admin) await db.from("profiles").update({ platform_role: "super_admin" }).eq("id", data.user.id);
  const browser = new Browser();
  const login = await browser.call("POST", "/auth/login", { email, password: PASSWORD });
  if (login.status !== 200) throw new Error(`login failed: ${JSON.stringify(login.body)}`);
  return { id: data.user.id, email, name, browser };
}

/** The same person talking to the database directly with their own token, bypassing our API. */
export async function directDb(user: User) {
  const client = publicDb();
  const { error } = await client.auth.signInWithPassword({ email: user.email, password: PASSWORD });
  if (error) throw error;
  return client;
}

export async function createOrg(owner: User, name = `Org ${randomUUID().slice(0, 8)}`, plan?: "team" | "business") {
  const { status, body } = await owner.browser.call<{ id: string }>("POST", "/orgs", { name });
  if (status !== 200) throw new Error(JSON.stringify(body));
  if (plan) {
    const { data } = await db.from("plans").select("id").eq("code", plan).single();
    await db.from("subscriptions").update({ plan_id: data!.id, current_period_end: new Date(Date.now() + 30 * 86_400_000).toISOString() }).eq("organization_id", body.id);
  }
  return body.id;
}

type Permissions = Database["public"]["Enums"]["org_permission"][];
export async function addMember(orgId: string, permissions: Permissions = []) {
  const user = await createUser();
  const { data, error } = await db.from("organization_members").insert({ organization_id: orgId, user_id: user.id, role: "member", permissions }).select("id").single();
  if (error) throw error;
  return { ...user, memberId: data.id };
}

export interface Ticket { id: string; path: string; token: string; endpoint: string; bucket: string }
export const transfer = (ticket: Ticket, data: Buffer) => new Promise<void>((resolve, reject) => {
  new tus.Upload(data, {
    endpoint: ticket.endpoint, headers: { "x-signature": ticket.token }, chunkSize: 6 * 1024 * 1024, uploadDataDuringCreation: true, retryDelays: null,
    metadata: { bucketName: ticket.bucket, objectName: ticket.path, contentType: "application/octet-stream" }, onSuccess: () => resolve(), onError: reject,
  }).start();
});

export async function waitFor<T>(what: string, probe: () => Promise<T | null | undefined | false>, timeout = 20_000): Promise<T> {
  const end = Date.now() + timeout;
  for (;;) {
    const value = await probe();
    if (value) return value;
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 100));
  }
}

/** Uploads like the browser does and waits for the worker's verdict. */
export async function uploadBuild(user: User, orgId: string, ipa: IpaOptions | Buffer = {}, extra: { distribution_record_id?: string; application_id?: string } = {}) {
  const file = Buffer.isBuffer(ipa) ? ipa : await buildIpa(ipa);
  const ticket = await user.browser.call<Ticket>("POST", `/orgs/${orgId}/uploads`, { file_name: "Demo.ipa", file_size: file.length, ...extra });
  if (ticket.status !== 200) throw new Error(JSON.stringify(ticket.body));
  await transfer(ticket.body, file);
  const done = await user.browser.call("POST", `/orgs/${orgId}/uploads/${ticket.body.id}/complete`);
  if (done.status !== 200) throw new Error(JSON.stringify(done.body));
  const upload = await waitFor("validation", async () => {
    const { data } = await db.from("ipa_uploads").select("*").eq("id", ticket.body.id).single();
    return data && ["completed", "failed"].includes(data.status) && data;
  });
  return { ...upload, ticket: ticket.body, file };
}
