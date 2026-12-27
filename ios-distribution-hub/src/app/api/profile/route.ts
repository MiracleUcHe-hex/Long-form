import { route } from "@/lib/api";
import { must } from "@/lib/errors";
import { profileSchema } from "@/lib/schemas";

export const PATCH = route({ access: "user", body: profileSchema }, async ({ body, db, profile }) => {
  must(await db.from("profiles").update({ full_name: body.full_name }).eq("id", profile.id).select("id"));
});
