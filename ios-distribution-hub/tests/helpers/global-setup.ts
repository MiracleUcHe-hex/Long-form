import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { loadEnvFile } from "node:process";
import type { TestProject } from "vitest/node";
import { PAYSTACK_SECRET, startFakeApple, startFakePaystack } from "./fakes";

const PORT = 3100;

/** Runs the production build and the real worker against local Supabase, with fake Apple and Paystack servers. */
export default async function setup(project: TestProject) {
  if (existsSync(".env.local")) loadEnvFile(".env.local");
  const host = new URL(process.env.SUPABASE_URL ?? "http://missing").hostname;
  if (host !== "127.0.0.1" && host !== "localhost") throw new Error("Integration tests only run against a local Supabase. Check SUPABASE_URL.");
  if (!existsSync(".next/BUILD_ID") || !existsSync("dist/worker.mjs")) throw new Error("Build first: npm run test:integration does this for you.");

  const [apple, paystack] = await Promise.all([startFakeApple(), startFakePaystack()]);
  const appUrl = `http://localhost:${PORT}`;
  const env = {
    ...process.env, NODE_ENV: "production" as const, APP_URL: appUrl, PORT: String(PORT), MAX_IPA_SIZE_MB: "50", WORKER_POLL_MS: "150",
    APPLE_API_URL: apple.url, PAYSTACK_API_URL: paystack.url, PAYSTACK_SECRET_KEY: PAYSTACK_SECRET,
  };
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const { data: plans } = await db.from("plans").select("id, code, paystack_plan_code").in("code", ["team", "business"]);
  for (const plan of plans ?? []) await db.from("plans").update({ paystack_plan_code: `PLN_test_${plan.code}` }).eq("id", plan.id);

  const children: ChildProcess[] = [
    spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { env, stdio: ["ignore", "ignore", "inherit"] }),
    spawn(process.execPath, ["dist/worker.mjs"], { env, stdio: ["ignore", "ignore", "inherit"] }),
  ];
  let exited = "";
  children.forEach((child, i) => child.on("exit", (code) => (exited = `${["web server", "worker"][i]} exited with ${code}`)));
  for (let i = 0; ; i++) {
    if (exited || i > 120) throw new Error(exited || "The web server did not start");
    if (await fetch(`${appUrl}/api/health`).then((r) => r.ok, () => false)) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  project.provide("appUrl", appUrl);
  project.provide("appleUrl", apple.url);
  project.provide("paystackUrl", paystack.url);

  return async () => {
    children.forEach((child) => child.kill("SIGTERM"));
    for (const plan of plans ?? []) await db.from("plans").update({ paystack_plan_code: plan.paystack_plan_code }).eq("id", plan.id);
    for (const { server } of [apple, paystack]) { server.closeAllConnections(); server.close(); }
  };
}

declare module "vitest" {
  export interface ProvidedContext { appUrl: string; appleUrl: string; paystackUrl: string }
}
