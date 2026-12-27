import type { Enums } from "@/lib/database.types";

export type Tone = "neutral" | "info" | "ok" | "warn" | "bad";
type Meta = { label: string; tone: Tone };

export const DISTRIBUTION: Record<Enums<"distribution_status">, Meta> = {
  draft: { label: "Draft", tone: "neutral" },
  uploaded: { label: "Uploaded", tone: "info" },
  validating: { label: "Validating", tone: "info" },
  ready_for_submission: { label: "Ready for submission", tone: "neutral" },
  submitted: { label: "Submitted", tone: "info" },
  in_review: { label: "In review", tone: "info" },
  approved: { label: "Approved", tone: "ok" },
  available: { label: "Available", tone: "ok" },
  rejected: { label: "Rejected", tone: "bad" },
  failed: { label: "Failed", tone: "bad" },
};
export const UPLOAD: Record<Enums<"upload_status">, Meta> = {
  pending: { label: "Uploading", tone: "neutral" },
  uploaded: { label: "Queued", tone: "info" },
  validating: { label: "Validating", tone: "info" },
  completed: { label: "Validated", tone: "ok" },
  failed: { label: "Failed", tone: "bad" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};
export const JOB: Record<Enums<"job_status">, Meta> = {
  queued: { label: "Queued", tone: "neutral" },
  running: { label: "Running", tone: "info" },
  succeeded: { label: "Succeeded", tone: "ok" },
  failed: { label: "Failed", tone: "bad" },
};
export const JOB_TYPE: Record<Enums<"job_type">, string> = {
  ipa_validation: "IPA validation", apple_sync: "Apple sync", apple_build_upload: "Delivery to Apple",
};
export const VERIFICATION: Record<Enums<"verification_status">, Meta> = {
  unverified: { label: "Not verified", tone: "neutral" },
  pending: { label: "Under review", tone: "warn" },
  verified: { label: "Verified", tone: "ok" },
  rejected: { label: "Declined", tone: "bad" },
};
export const SUBSCRIPTION: Record<Enums<"subscription_status">, Meta> = {
  active: { label: "Active", tone: "ok" },
  non_renewing: { label: "Ends after this period", tone: "warn" },
  past_due: { label: "Payment overdue", tone: "bad" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};
export const PAYMENT: Record<Enums<"payment_status">, Meta> = {
  pending: { label: "Pending", tone: "neutral" },
  success: { label: "Paid", tone: "ok" },
  failed: { label: "Failed", tone: "bad" },
};
export const INTEGRATION: Record<Enums<"integration_status">, Meta> = {
  connected: { label: "Connected", tone: "ok" },
  error: { label: "Needs attention", tone: "bad" },
  disconnected: { label: "Not connected", tone: "neutral" },
};
export const METHOD: Record<Enums<"distribution_method">, string> = {
  app_store: "App Store", custom_app: "Custom App", testflight: "TestFlight",
};
export const SIGNING: Record<string, string> = {
  app_store: "App Store Connect", ad_hoc: "Ad hoc", development: "Development", enterprise: "Enterprise (in-house)",
  unknown: "Could not be determined", unsigned: "Not signed",
};
