export type SigningType = "app_store" | "ad_hoc" | "development" | "enterprise" | "unknown" | "unsigned";

export interface SigningInfo {
  type: SigningType;
  team_id: string | null;
  team_name: string | null;
  profile_name: string | null;
  profile_expires_at: string | null;
}

export interface IpaMetadata {
  bundle_identifier: string;
  name: string;
  version: string;
  build_number: string;
  minimum_os_version: string | null;
  device_families: string[];
  required_capabilities: string[];
  sdk_version: string | null;
  signing: SigningInfo;
  warnings: string[];
}

export interface IpaInspection {
  metadata: IpaMetadata;
  icon: Buffer | null;
}
