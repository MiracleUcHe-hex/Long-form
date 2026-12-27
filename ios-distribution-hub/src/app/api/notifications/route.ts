import { z } from "zod";
import { route } from "@/lib/api";
import { must } from "@/lib/errors";

export const GET = route({ access: "user" }, async ({ db, profile }) => {
  const [list, unread] = await Promise.all([
    db.from("notifications").select("id, type, title, body, link, read_at, created_at").eq("user_id", profile.id).order("created_at", { ascending: false }).limit(8),
    db.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", profile.id).is("read_at", null),
  ]);
  return { notifications: must(list), unread: unread.count ?? 0 };
});

/** Marks one notification, or all of them, as read. */
export const POST = route({ access: "user", body: z.object({ id: z.uuid().optional() }) }, async ({ body, db, profile }) => {
  let query = db.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", profile.id).is("read_at", null);
  if (body.id) query = query.eq("id", body.id);
  must(await query.select("id"));
});
