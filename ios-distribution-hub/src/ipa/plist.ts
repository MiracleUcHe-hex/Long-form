import * as bplist from "bplist-parser";
import * as plist from "plist";
import { IpaValidationError } from "./errors";

export type PlistDict = Record<string, unknown>;

export function parsePlist(data: Buffer, label: string): PlistDict {
  let value: unknown;
  try {
    if (data.subarray(0, 6).toString("latin1") === "bplist") {
      value = bplist.parseBuffer(data)[0];
    } else {
      const xml = data.toString("utf8");
      if (/<!ENTITY/i.test(xml)) throw new Error("entity declarations are not allowed");
      value = plist.parse(xml);
    }
  } catch {
    throw new IpaValidationError("INVALID_PLIST", `${label} is not a valid property list.`);
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new IpaValidationError("INVALID_PLIST", `${label} does not contain a dictionary.`);
  }
  return value as PlistDict;
}

/** Trims, strips control characters and caps length: these strings end up in the UI. */
export function text(value: unknown, max = 255): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const clean = String(value).replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, max);
  return clean || null;
}

export function strings(value: unknown, max = 50): string[] {
  if (Array.isArray(value)) return value.map((v) => text(v, 100)).filter((v): v is string => v !== null).slice(0, max);
  // UIRequiredDeviceCapabilities may be a { capability: boolean } dictionary.
  if (value && typeof value === "object") {
    return Object.entries(value).filter(([, on]) => on === true).map(([key]) => key.slice(0, 100)).slice(0, max);
  }
  return [];
}
