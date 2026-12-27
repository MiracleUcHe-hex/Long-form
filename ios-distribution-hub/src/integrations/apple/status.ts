import type { Enums } from "@/lib/database.types";

type Status = Enums<"distribution_status">;
export interface AppleStatus {
  status: Status;
  message: string;
}

// Values of AppVersionState and ExternalBetaState in Apple's OpenAPI specification.
// Unlisted states (e.g. REPLACED_WITH_NEW_VERSION) leave our record unchanged.
const VERSION: Record<string, AppleStatus> = {
  PREPARE_FOR_SUBMISSION: { status: "ready_for_submission", message: "Being prepared in App Store Connect" },
  READY_FOR_REVIEW: { status: "ready_for_submission", message: "Added to a submission that has not been sent to App Review" },
  DEVELOPER_REJECTED: { status: "ready_for_submission", message: "Withdrawn from review by your team" },
  WAITING_FOR_REVIEW: { status: "submitted", message: "Waiting for App Review" },
  WAITING_FOR_EXPORT_COMPLIANCE: { status: "submitted", message: "Waiting for export compliance" },
  IN_REVIEW: { status: "in_review", message: "In review" },
  ACCEPTED: { status: "approved", message: "Accepted by Apple" },
  PENDING_DEVELOPER_RELEASE: { status: "approved", message: "Approved. Release it from App Store Connect" },
  PENDING_APPLE_RELEASE: { status: "approved", message: "Approved. Waiting for Apple to release it" },
  PROCESSING_FOR_DISTRIBUTION: { status: "approved", message: "Approved. Processing for distribution" },
  READY_FOR_DISTRIBUTION: { status: "available", message: "Available for distribution" },
  REJECTED: { status: "rejected", message: "Rejected by App Review. Read the details in App Store Connect" },
  METADATA_REJECTED: { status: "rejected", message: "Metadata rejected. Read the details in App Store Connect" },
  INVALID_BINARY: { status: "failed", message: "Apple reported the binary as invalid" },
};

const BETA: Record<string, AppleStatus> = {
  READY_FOR_BETA_SUBMISSION: { status: "ready_for_submission", message: "Ready to submit for beta review" },
  MISSING_EXPORT_COMPLIANCE: { status: "ready_for_submission", message: "Answer the export compliance question in App Store Connect" },
  IN_EXPORT_COMPLIANCE_REVIEW: { status: "submitted", message: "In export compliance review" },
  WAITING_FOR_BETA_REVIEW: { status: "submitted", message: "Waiting for beta review" },
  IN_BETA_REVIEW: { status: "in_review", message: "In beta review" },
  BETA_APPROVED: { status: "approved", message: "Approved for external testing" },
  READY_FOR_BETA_TESTING: { status: "approved", message: "Ready for external testing" },
  IN_BETA_TESTING: { status: "available", message: "Available to external testers" },
  BETA_REJECTED: { status: "rejected", message: "Rejected by beta review. Read the details in App Store Connect" },
  PROCESSING_EXCEPTION: { status: "failed", message: "Apple could not process the build" },
};

export const fromVersionState = (state: string): AppleStatus | null => VERSION[state] ?? null;
export const fromBetaState = (state: string): AppleStatus | null => BETA[state] ?? null;
