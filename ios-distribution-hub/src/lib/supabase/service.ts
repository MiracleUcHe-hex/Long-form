import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { env } from "@/lib/env";

export type Db = SupabaseClient<Database>;
let client: Db | undefined;

/** Bypasses RLS. Use only after the caller has been authorized (API handlers) or in the worker. */
export function serviceDb(): Db {
  client ??= createClient<Database>(env().SUPABASE_URL, env().SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
