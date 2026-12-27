import { route } from "@/lib/api";
import { userDb } from "@/lib/supabase/server";

export const POST = route({ access: "public" }, async () => {
  await (await userDb()).auth.signOut({ scope: "local" });
});
