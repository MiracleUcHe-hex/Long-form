import { hostname } from "node:os";
import { serviceDb } from "@/lib/supabase/service";
import { processNextJob, runMaintenance } from "./processor";

const pollMs = Number(process.env.WORKER_POLL_MS ?? 2000);
const syncMinutes = Number(process.env.APPLE_SYNC_INTERVAL_MINUTES ?? 30);
const workerId = `${hostname()}:${process.pid}`;
let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => (stopping = true));

const db = serviceDb();
console.log(JSON.stringify({ message: "worker started", workerId, pollMs }));
let nextMaintenance = 0;
while (!stopping) {
  try {
    if (Date.now() >= nextMaintenance) {
      nextMaintenance = Date.now() + 60_000;
      await runMaintenance(db, syncMinutes);
    }
    if (await processNextJob(db, workerId)) continue;
  } catch (error) {
    console.error("worker loop error", error); // e.g. the database is briefly unreachable
  }
  await new Promise((resolve) => setTimeout(resolve, pollMs));
}
console.log(JSON.stringify({ message: "worker stopped", workerId }));
