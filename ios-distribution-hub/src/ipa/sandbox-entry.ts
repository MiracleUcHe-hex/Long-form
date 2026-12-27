// Entry point of the isolated inspection process (see src/worker/sandbox.ts).
import { IpaValidationError } from "./errors";
import { inspectIpa } from "./inspect";

inspectIpa(process.argv[2]).then(
  ({ metadata, icon }) => process.stdout.write(JSON.stringify({ ok: true, metadata, icon: icon?.toString("base64") ?? null })),
  (error: unknown) => {
    if (!(error instanceof IpaValidationError)) throw error;
    process.stdout.write(JSON.stringify({ ok: false, code: error.code, message: error.message }));
  },
);
