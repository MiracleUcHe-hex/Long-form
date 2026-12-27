import { createClient } from "@supabase/supabase-js";
import { route } from "@/lib/api";
import { env } from "@/lib/env";
import { ApiError } from "@/lib/errors";
import { changePasswordSchema } from "@/lib/schemas";
import { userDb } from "@/lib/supabase/server";

export const POST = route(
  { access: "user", body: changePasswordSchema, limit: { name: "password", max: 10, windowSeconds: 3600 } },
  async ({ body, profile }) => {
    // Checked on a throwaway client so the current session is untouched.
    const probe = createClient(env().SUPABASE_URL, env().SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
    const { error: wrong } = await probe.auth.signInWithPassword({ email: profile.email, password: body.current_password });
    if (wrong) throw new ApiError(403, "WRONG_PASSWORD", "Your current password is incorrect.", { current_password: "This is incorrect." });
    const auth = (await userDb()).auth;
    const { error } = await auth.updateUser({ password: body.password });
    if (error) throw new ApiError(422, "PASSWORD_REJECTED", error.message);
    await auth.signOut({ scope: "others" });
  },
);
