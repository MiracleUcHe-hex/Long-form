import { z } from "zod";

// Server-only configuration. None of these are NEXT_PUBLIC_, so none can reach the browser.
const schema = z.object({
  APP_URL: z.url().default("http://localhost:3000"),
  SUPABASE_URL: z.url(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SUPABASE_SECRET_KEY: z.string().min(1),
  CREDENTIALS_ENCRYPTION_KEY: z.string().refine((v) => Buffer.from(v, "base64").length === 32, "must be 32 bytes, base64-encoded"),
  MAX_IPA_SIZE_MB: z.coerce.number().int().positive().default(50),
  PAYSTACK_SECRET_KEY: z.string().optional().transform((v) => v || undefined),
  PAYSTACK_API_URL: z.url().default("https://api.paystack.co"),
  APPLE_API_URL: z.url().default("https://api.appstoreconnect.apple.com"),
});

export type Env = z.infer<typeof schema>;
let cached: Env | undefined;

export function env(): Env {
  if (!cached) {
    const result = schema.safeParse(process.env);
    if (!result.success) {
      const problems = result.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
      throw new Error(`Invalid environment configuration (see .env.example):\n${problems}`);
    }
    cached = result.data;
  }
  return cached;
}
