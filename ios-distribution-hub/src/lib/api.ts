import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { env } from "@/lib/env";
import { ApiError, forbidden, must, notFound } from "@/lib/errors";
import { can, type Membership, type Permission } from "@/lib/permissions";
import { getMembership, getProfile, type Organization, type Profile } from "@/lib/session";
import { serviceDb, type Db } from "@/lib/supabase/service";

type Access = "public" | "user" | "org" | "admin";
type Params = Record<string, string>;

interface Options<A extends Access, B extends z.ZodType> {
  access: A;
  /** Organization permission required (access: "org" only). */
  permission?: Permission;
  body?: B;
  /** Requests allowed per window; counted per user, or per IP address when public. */
  limit?: { name: string; max: number; windowSeconds: number };
}

interface Context<A extends Access, B> {
  req: NextRequest;
  params: Params;
  body: B;
  ip: string;
  /** Service-role client. Always filter by the authorized organization or user. */
  db: Db;
  profile: A extends "public" ? null : Profile;
  org: A extends "org" ? Organization : null;
  member: A extends "org" ? Membership : null;
}

/**
 * Wraps every API route: origin check, authentication, suspension, organization membership,
 * permission, rate limit, input validation, then the handler, with uniform error responses.
 */
export function route<A extends Access, B extends z.ZodType = z.ZodUndefined>(
  options: Options<A, B>,
  handler: (ctx: Context<A, z.infer<B>>) => Promise<Response | object | void>,
) {
  return async (req: NextRequest, { params }: { params: Promise<Params> }): Promise<Response> => {
    try {
      checkOrigin(req);
      const db = serviceDb();
      const ip = clientIp(req);
      const args = (await params) ?? {};
      for (const [name, value] of Object.entries(args)) {
        if (name.endsWith("Id") && !z.uuid().safeParse(value).success) throw notFound();
      }

      let profile: Profile | null = null;
      let membership: { org: Organization; member: Membership } | null = null;
      if (options.access !== "public") {
        profile = await getProfile();
        if (!profile) throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
        if (profile.suspended_at) throw forbidden("Your account is suspended.");
      }
      if (options.access === "admin" && profile!.platform_role !== "super_admin") throw notFound();
      if (options.access === "org") {
        membership = await getMembership(args.orgId, profile!.id);
        if (!membership) throw notFound("Organization");
        if (membership.org.suspended_at) throw forbidden("This organization is suspended.");
        if (options.permission && !can(membership.member, options.permission)) throw forbidden();
      }
      if (options.limit) {
        const { name, max, windowSeconds } = options.limit;
        await rateLimit(db, `${name}:${profile?.id ?? ip}`, max, windowSeconds);
      }
      const body = options.body ? options.body.parse(await readJson(req)) : undefined;

      const result = await handler({
        req, params: args, body, ip, db, profile, org: membership?.org ?? null, member: membership?.member ?? null,
      } as Context<A, z.infer<B>>);
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (error) {
      return errorResponse(error, req);
    }
  };
}

export async function rateLimit(db: Db, key: string, max: number, windowSeconds: number) {
  const { data, error } = await db.rpc("hit_rate_limit", { p_key: key, p_limit: max, p_window_seconds: windowSeconds });
  if (error) throw new Error(`Rate limiter unavailable: ${error.message}`);
  if (!data) throw new ApiError(429, "RATE_LIMITED", "Too many attempts. Wait a few minutes and try again.");
}

export async function audit(
  ctx: { db: Db; ip: string; profile: Profile | null; org: Organization | null },
  action: string, targetType: string, targetId: string, metadata: Record<string, string | number | boolean | null | string[]> = {},
) {
  must(await ctx.db.from("audit_logs").insert({
    organization_id: ctx.org?.id ?? null, actor_id: ctx.profile?.id ?? null, action,
    target_type: targetType, target_id: targetId, metadata, ip_address: ctx.ip,
  }));
}

/** CSRF defence on top of SameSite cookies: browsers always send Origin on cross-site writes. */
function checkOrigin(req: NextRequest) {
  if (req.method === "GET" || req.method === "HEAD") return;
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(env().APP_URL).origin) throw forbidden("Cross-origin request refused.");
}

function clientIp(req: NextRequest) {
  return req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}

async function readJson(req: NextRequest): Promise<unknown> {
  if (!req.headers.get("content-type")?.startsWith("application/json")) {
    throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Send the request as JSON.");
  }
  const raw = await req.text();
  if (raw.length > 100_000) throw new ApiError(413, "TOO_LARGE", "The request is too large.");
  try {
    return JSON.parse(raw);
  } catch {
    throw new ApiError(400, "INVALID_JSON", "The request is not valid JSON.");
  }
}

function errorResponse(error: unknown, req: NextRequest) {
  if (error instanceof z.ZodError) {
    const fields = Object.fromEntries(error.issues.map((i) => [i.path.join("."), i.message]));
    return NextResponse.json({ error: { code: "INVALID_INPUT", message: error.issues[0].message, fields } }, { status: 422 });
  }
  if (error instanceof ApiError) {
    return NextResponse.json({ error: { code: error.code, message: error.message, fields: error.fields } }, { status: error.status });
  }
  console.error("Unhandled API error", { method: req.method, path: req.nextUrl.pathname, error });
  return NextResponse.json({ error: { code: "INTERNAL", message: "Something went wrong on our side. Try again." } }, { status: 500 });
}
