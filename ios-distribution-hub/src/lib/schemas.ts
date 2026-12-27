import { z } from "zod";
import { PERMISSION_VALUES } from "@/lib/permissions";

// Shared by API routes (authoritative) and forms (early feedback).
const blankToNull = (max: number) => z.string().trim().max(max).transform((v) => v || null).nullable();
const optional = (max: number) => blankToNull(max).default(null);

export const email = z.email("Enter a valid email address.").max(254).transform((v) => v.toLowerCase());
export const password = z.string().min(10, "Use at least 10 characters.").max(72, "Use at most 72 characters.");

export const registerSchema = z.object({
  full_name: z.string().trim().min(1, "Enter your name.").max(120),
  email,
  password,
});
export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password.").max(200) });
export const emailSchema = z.object({ email });
export const newPasswordSchema = z.object({ password });
export const changePasswordSchema = z.object({ current_password: z.string().min(1, "Enter your current password.").max(200), password });
export const profileSchema = z.object({ full_name: z.string().trim().min(1, "Enter your name.").max(120) });

export const organizationSchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters.").max(120),
  legal_name: optional(200),
  website: z.union([z.literal("").transform(() => null), z.url({ protocol: /^https?$/, error: "Enter a full address, such as https://example.com." }).max(300)]).nullable().default(null),
  contact_email: z.union([z.literal("").transform(() => null), email]).nullable().default(null),
  country: z.union([z.literal("").transform(() => null), z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "Use a two-letter country code, such as NG.")]).nullable().default(null),
  registration_number: optional(80),
  duns_number: z.union([z.literal("").transform(() => null), z.string().trim().regex(/^\d{9}$/, "A D-U-N-S number has 9 digits.")]).nullable().default(null),
  description: optional(2000),
});

const access = {
  role: z.enum(["owner", "member"]),
  permissions: z.array(z.enum(PERMISSION_VALUES)).max(PERMISSION_VALUES.length).default([]),
};
export const inviteSchema = z.object({ email, ...access });
export const memberSchema = z.object(access);

export const uploadSchema = z.object({
  file_name: z.string().trim().min(1).max(255).refine((v) => /\.ipa$/i.test(v), "Choose a file that ends in .ipa."),
  file_size: z.number().int().positive("The file is empty."),
  application_id: z.uuid().nullable().default(null),
  distribution_record_id: z.uuid().nullable().default(null),
});

export const releaseSchema = z.object({
  application_id: z.uuid("Choose an application."),
  app_version_id: z.uuid().nullable().default(null),
  method: z.enum(["app_store", "custom_app", "testflight"]),
  notes: optional(4000),
  recipient_name: optional(200),
  recipient_abm_id: optional(40),
}).refine((v) => v.method !== "custom_app" || v.recipient_name, { path: ["recipient_name"], message: "Enter the organization that will receive the app." });

export const releaseUpdateSchema = z.object({
  // No defaults here: an omitted field must stay as it is.
  notes: blankToNull(4000).optional(),
  recipient_name: blankToNull(200).optional(),
  recipient_abm_id: blankToNull(40).optional(),
  app_version_id: z.uuid().optional(),
});

export const appleConnectSchema = z.object({
  issuer_id: z.uuid("The issuer ID looks like 57246542-96fe-1a63-e053-0824d011072a."),
  key_id: z.string().trim().regex(/^[A-Z0-9]{8,12}$/, "The key ID has 10 letters and digits."),
  team_id: z.union([z.literal("").transform(() => null), z.string().trim().regex(/^[A-Z0-9]{10}$/, "A team ID has 10 letters and digits.")]).nullable().default(null),
  private_key: z.string().trim().min(1, "Choose the .p8 key file.").max(5000),
});

export const checkoutSchema = z.object({ plan_id: z.uuid() });
export const verifyPaymentSchema = z.object({ reference: z.string().regex(/^idh_[a-z0-9-]{10,60}$/) });

export const suspensionSchema = z.object({ suspend: z.boolean(), reason: z.string().trim().max(500).default("") })
  .refine((v) => !v.suspend || v.reason, { path: ["reason"], message: "Give a reason. It is stored in the audit log." });
export const verificationReviewSchema = z.object({ approve: z.boolean(), note: z.string().trim().max(500).default("") })
  .refine((v) => v.approve || v.note, { path: ["note"], message: "Explain what the organization needs to correct." });
export const planSchema = z.object({
  code: z.string().trim().regex(/^[a-z0-9_-]{2,40}$/, "Use lowercase letters, digits, - and _."),
  name: z.string().trim().min(1, "Enter a name.").max(60),
  description: z.string().trim().max(300).default(""),
  price_minor: z.number().int().min(0).max(2_000_000_000),
  currency: z.string().regex(/^[A-Z]{3}$/),
  billing_interval: z.enum(["monthly", "annually"]),
  paystack_plan_code: z.string().trim().max(80).transform((v) => v || null).nullable(),
  max_applications: z.number().int().positive(),
  max_members: z.number().int().positive(),
  max_storage_bytes: z.number().int().positive(),
  max_upload_bytes: z.number().int().positive(),
  features: z.array(z.string().trim().min(1).max(120)).max(12),
  is_active: z.boolean(),
  sort_order: z.number().int().min(0).max(1000),
});
export const adminSubscriptionSchema = z.object({ plan_id: z.uuid(), until: z.iso.date().nullable().default(null) });
