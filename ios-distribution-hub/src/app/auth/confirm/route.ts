import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { RECOVERY_COOKIE } from "@/lib/recovery";
import { sessionCookieOptions, userDb } from "@/lib/supabase/server";

/** Target of the links in confirmation and recovery emails. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const type = searchParams.get("type");
  const token_hash = searchParams.get("token_hash");
  const to = (path: string) => NextResponse.redirect(new URL(path, env().APP_URL));

  if (!token_hash || (type !== "email" && type !== "recovery")) return to("/login?error=link");
  const { data, error } = await (await userDb()).auth.verifyOtp({ type, token_hash });
  if (error || !data.user) return to(type === "recovery" ? "/forgot-password?error=link" : "/login?error=link");
  if (type === "email") return to("/dashboard");

  const response = to("/reset-password");
  response.cookies.set(RECOVERY_COOKIE, data.user.id, { ...sessionCookieOptions(), sameSite: "lax", maxAge: 900 });
  return response;
}
