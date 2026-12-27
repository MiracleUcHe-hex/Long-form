import { audit, route } from "@/lib/api";
import { forbidden, must, notFound } from "@/lib/errors";
import { memberChangeProblem } from "@/lib/permissions";
import { memberSchema } from "@/lib/schemas";
import type { Db } from "@/lib/supabase/service";

async function findTarget(db: Db, orgId: string, id: string) {
  const { data } = await db.from("organization_members").select("id, user_id, role, permissions").eq("id", id).eq("organization_id", orgId).maybeSingle();
  if (!data) throw notFound("Member");
  return data;
}

export const PATCH = route({ access: "org", body: memberSchema }, async (ctx) => {
  const { body, db, org, member, params } = ctx;
  const target = await findTarget(db, org.id, params.memberId);
  const problem = memberChangeProblem(member, target, body);
  if (problem) throw forbidden(problem);
  must(await db.from("organization_members").update({ role: body.role, permissions: body.role === "owner" ? [] : body.permissions })
    .eq("id", target.id).eq("organization_id", org.id).select("id"));
  await audit(ctx, "member.updated", "profile", target.user_id, { role: body.role, permissions: body.permissions });
});

/** Removes a member, or lets someone leave. The database refuses to remove the last owner. */
export const DELETE = route({ access: "org" }, async (ctx) => {
  const { db, org, member, params } = ctx;
  const target = await findTarget(db, org.id, params.memberId);
  const leaving = target.user_id === member.user_id;
  const problem = leaving ? null : memberChangeProblem(member, target);
  if (problem) throw forbidden(problem);
  must(await db.from("organization_members").delete().eq("id", target.id).eq("organization_id", org.id).select("id"));
  await audit(ctx, leaving ? "member.left" : "member.removed", "profile", target.user_id);
});
