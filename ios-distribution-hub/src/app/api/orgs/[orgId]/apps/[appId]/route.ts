import { route } from "@/lib/api";
import { must } from "@/lib/errors";

export const DELETE = route({ access: "org", permission: "apps.manage" }, async ({ db, org, profile, params }) => {
  const paths = must(await db.rpc("delete_application", { p_org: org.id, p_application: params.appId, p_actor: profile.id }));
  if (paths.length > 0) await db.storage.from("ipa-files").remove(paths);
});
