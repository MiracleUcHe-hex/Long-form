import { route } from "@/lib/api";
import { emailSchema } from "@/lib/schemas";
import { userDb } from "@/lib/supabase/server";

export const POST = route(
  { access: "public", body: emailSchema, limit: { name: "resend", max: 5, windowSeconds: 3600 } },
  async ({ body }) => {
    await (await userDb()).auth.resend({ type: "signup", email: body.email }); // outcome deliberately not revealed
  },
);
