// Makes an existing, confirmed account a platform administrator:  npm run admin:grant -- person@example.com
import { createClient } from "@supabase/supabase-js";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Usage: npm run admin:grant -- <email>");
  process.exit(1);
}
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const { data: profile, error } = await db.from("profiles").select("id, platform_role").eq("email", email).maybeSingle();
if (error) throw error;
if (!profile) {
  console.error("No account uses that address. Register and confirm it first.");
  process.exit(1);
}
if (profile.platform_role === "super_admin") {
  console.log("Already an administrator.");
  process.exit(0);
}
// The audit entry comes first: if it cannot be written, nothing is granted.
const log = await db.from("audit_logs").insert({
  actor_id: null, action: "admin.role_granted", target_type: "profile", target_id: profile.id, is_admin_action: true, metadata: { via: "command line" },
});
if (log.error) throw log.error;
const update = await db.from("profiles").update({ platform_role: "super_admin" }).eq("id", profile.id);
if (update.error) throw update.error;
console.log("Administrator access granted.");
