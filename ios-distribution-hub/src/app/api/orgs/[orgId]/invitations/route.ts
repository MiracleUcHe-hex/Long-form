import { audit, route } from "@/lib/api";
import { ApiError, forbidden, must } from "@/lib/errors";
import { memberChangeProblem } from "@/lib/permissions";
import { inviteSchema } from "@/lib/schemas";

export const POST = route(
  { access: "org", permission: "members.manage", body: inviteSchema, limit: { name: "invite", max: 50, windowSeconds: 3600 } },
  async (ctx) => {
    const { body, db, org, member, profile } = ctx;
    const problem = memberChangeProblem(member, null, body);
    if (problem) throw forbidden(problem);

    const [plan] = must(await db.rpc("effective_plan", { p_org: org.id }));
    const members = must(await db.from("organization_members").select("user_id, profiles!inner(email)").eq("organization_id", org.id));
    if (members.some((m) => m.profiles.email === body.email)) throw new ApiError(409, "ALREADY_MEMBER", "This person is already on the team.");
    await db.from("organization_invitations").update({ status: "revoked" })
      .eq("organization_id", org.id).eq("status", "pending").lt("expires_at", new Date().toISOString());
    const { count } = await db.from("organization_invitations").select("id", { count: "exact", head: true }).eq("organization_id", org.id).eq("status", "pending");
    if (members.length + (count ?? 0) >= plan.max_members) {
      throw new ApiError(402, "PLAN_LIMIT", `Your plan includes ${plan.max_members} members, counting open invitations.`);
    }

    const { data: invite, error } = await db.from("organization_invitations").insert({
      organization_id: org.id, email: body.email, role: body.role,
      permissions: body.role === "owner" ? [] : body.permissions, invited_by: profile.id,
    }).select("id").single();
    if (error?.code === "23505") throw new ApiError(409, "ALREADY_INVITED", "This person already has an open invitation.");
    if (error) throw new Error(error.message);

    const { data: existing } = await db.from("profiles").select("id").eq("email", body.email).maybeSingle();
    if (existing) {
      must(await db.from("notifications").insert({
        user_id: existing.id, type: "member.invited", title: `Invitation to ${org.name}`,
        body: `${profile.full_name || profile.email} invited you to join.`, link: `/invitations/${invite.id}`,
      }).select("id"));
    }
    await audit(ctx, "member.invited", "invitation", invite.id, { email: body.email, role: body.role });
    return { id: invite.id };
  },
);
