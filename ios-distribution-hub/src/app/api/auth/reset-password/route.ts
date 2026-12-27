import { cookies } from "next/headers";
import { route } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { newPasswordSchema } from "@/lib/schemas";
import { userDb } from "@/lib/supabase/server";
import { RECOVERY_COOKIE } from "@/lib/recovery";

/** Only for sessions opened from a recovery email; signed-in users change it from their account page. */
export const POST = route(
  { access: "user", body: newPasswordSchema, limit: { name: "reset", max: 10, windowSeconds: 3600 } },
  async ({ body, profile }) => {
    const store = await cookies();
    if (store.get(RECOVERY_COOKIE)?.value !== profile.id) {
      throw new ApiError(403, "RECOVERY_EXPIRED", "This reset link has expired. Request a new one.");
    }
    const auth = (await userDb()).auth;
    const { error } = await auth.updateUser({ password: body.password });
    if (error) throw new ApiError(422, "PASSWORD_REJECTED", error.message);
    store.delete(RECOVERY_COOKIE);
    await auth.signOut({ scope: "others" });
  },
);
