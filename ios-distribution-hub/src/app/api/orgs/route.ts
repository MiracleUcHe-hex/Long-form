import { route } from "@/lib/api";
import { must } from "@/lib/errors";
import { organizationSchema } from "@/lib/schemas";

export const POST = route(
  { access: "user", body: organizationSchema, limit: { name: "create-org", max: 10, windowSeconds: 3600 } },
  async ({ body, db, profile }) => {
    const { name, ...details } = body;
    return { id: must(await db.rpc("create_organization", { p_user: profile.id, p_name: name, p_details: details })) };
  },
);
