import { route } from "@/lib/api";
import { emailSchema } from "@/lib/schemas";
import { userDb } from "@/lib/supabase/server";

export const POST = route(
  { access: "public", body: emailSchema, limit: { name: "forgot", max: 5, windowSeconds: 3600 } },
  async ({ body }) => {
    await (await userDb()).auth.resetPasswordForEmail(body.email); // outcome deliberately not revealed
  },
);
