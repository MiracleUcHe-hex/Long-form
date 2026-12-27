import { rateLimit, route } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { loginSchema } from "@/lib/schemas";
import { userDb } from "@/lib/supabase/server";

export const POST = route(
  { access: "public", body: loginSchema, limit: { name: "login", max: 30, windowSeconds: 900 } },
  async ({ body, db }) => {
    await rateLimit(db, `login-email:${body.email}`, 10, 900); // slows guessing spread across many addresses
    const auth = (await userDb()).auth;
    const { data, error } = await auth.signInWithPassword(body);
    if (error?.code === "email_not_confirmed") {
      throw new ApiError(403, "EMAIL_NOT_CONFIRMED", "Confirm your email address first. Check your inbox for the link.");
    }
    if (error || !data.user) throw new ApiError(401, "INVALID_CREDENTIALS", "The email or password is incorrect.");
    const { data: profile } = await db.from("profiles").select("suspended_at").eq("id", data.user.id).single();
    if (profile?.suspended_at) {
      await auth.signOut();
      throw new ApiError(403, "SUSPENDED", "This account is suspended. Contact support.");
    }
  },
);
