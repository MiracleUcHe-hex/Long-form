import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { validSignature } from "@/integrations/paystack/client";
import { handleWebhook } from "@/integrations/paystack/service";
import { env } from "@/lib/env";
import { serviceDb } from "@/lib/supabase/service";

export async function POST(request: NextRequest) {
  const secret = env().PAYSTACK_SECRET_KEY;
  if (!secret) return NextResponse.json({ error: "Billing is not configured" }, { status: 503 });
  const raw = await request.text();
  if (!validSignature(raw, request.headers.get("x-paystack-signature"), secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const db = serviceDb();
  const event = JSON.parse(raw);
  const event_key = createHash("sha256").update(raw).digest("hex");
  const { data: seen } = await db.from("webhook_events").select("processed_at").eq("provider", "paystack").eq("event_key", event_key).maybeSingle();
  if (seen?.processed_at) return NextResponse.json({ received: true, duplicate: true });
  await db.from("webhook_events").upsert(
    { provider: "paystack", event_key, event_type: String(event.event), payload: event },
    { onConflict: "provider,event_key", ignoreDuplicates: true },
  );
  try {
    await handleWebhook(db, event);
    await db.from("webhook_events").update({ processed_at: new Date().toISOString(), error: null }).eq("provider", "paystack").eq("event_key", event_key);
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Paystack webhook failed", { type: event.event, error });
    await db.from("webhook_events").update({ error: String(error).slice(0, 500) }).eq("provider", "paystack").eq("event_key", event_key);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 }); // Paystack retries
  }
}
