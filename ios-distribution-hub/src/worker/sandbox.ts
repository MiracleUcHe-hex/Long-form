import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { IpaValidationError } from "../ipa/errors";
import type { IpaMetadata } from "../ipa/types";

const TIMEOUT_MS = 120_000;
const MAX_OUTPUT = 10 * 1024 * 1024;

/**
 * Parses an untrusted IPA in a throwaway Node process with an empty environment (no secrets),
 * read access to that one file only, no filesystem writes, no child processes, a memory cap and
 * a deadline. A parser exploit or crash therefore cannot reach the worker's credentials.
 */
export async function inspectInSandbox(
  file: string,
  script = fileURLToPath(new URL("./ipa-sandbox.mjs", import.meta.url)),
): Promise<{ metadata: IpaMetadata; icon: Buffer | null }> {
  const child = spawn(
    process.execPath,
    ["--permission", `--allow-fs-read=${script}`, `--allow-fs-read=${file}`, "--max-old-space-size=512", "--no-warnings", script, file],
    { env: {} as NodeJS.ProcessEnv, stdio: ["ignore", "pipe", "pipe"], timeout: TIMEOUT_MS, killSignal: "SIGKILL" },
  );
  const out: Buffer[] = [];
  let size = 0;
  let stderr = "";
  child.stdout.on("data", (chunk: Buffer) => {
    size += chunk.length;
    if (size > MAX_OUTPUT) child.kill("SIGKILL");
    else out.push(chunk);
  });
  child.stderr.on("data", (chunk: Buffer) => (stderr = (stderr + chunk).slice(-2000)));
  const code = await new Promise<number | null>((resolve, reject) => child.on("error", reject).on("close", resolve));
  if (code !== 0) {
    console.error("IPA sandbox exited abnormally", { code, stderr });
    throw new IpaValidationError("UNREADABLE", "The file could not be processed safely. Export the build again and retry.");
  }
  const result = JSON.parse(Buffer.concat(out).toString("utf8"));
  if (!result.ok) throw new IpaValidationError(result.code, result.message);
  return { metadata: result.metadata, icon: result.icon ? Buffer.from(result.icon, "base64") : null };
}
