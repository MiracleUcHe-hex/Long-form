import { NextResponse } from "next/server";
import { serviceDb } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

export async function GET() {
  const { error } = await serviceDb().from("plans").select("id").limit(1);
  return NextResponse.json({ status: error ? "degraded" : "ok" }, { status: error ? 503 : 200 });
}
