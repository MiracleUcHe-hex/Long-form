import { route } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { registerSchema } from "@/lib/schemas";
import { userDb } from "@/lib/supabase/server";

export const POST = route(
  { access: "public", body: registerSchema, limit: { name: "register", max: 10, windowSeconds: 3600 } },
  async ({ body }) => {
    const { error } = await (await userDb()).auth.signUp({
      email: body.email, password: body.password, options: { data: { full_name: body.full_name } },
    });
    if (error?.code === "weak_password") throw new ApiError(422, "WEAK_PASSWORD", error.message);
    // Same answer whether or not the address is registered, so accounts cannot be enumerated.
    if (error && error.code !== "user_already_exists") throw new ApiError(502, "AUTH_ERROR", "We could not create the account. Try again in a minute.");
  },
);
