import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export function formatBytes(bytes: number): string {
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = bytes < 1 ? 0 : Math.min(Math.floor(Math.log2(bytes) / 10), units.length - 1);
  const value = bytes / 1024 ** i;
  return `${value >= 100 || Number.isInteger(value) ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

export function formatDate(value: string | null, withTime = false): string {
  if (!value) return "–";
  const text = new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC", ...(withTime && { hour: "2-digit", minute: "2-digit" }),
  }).format(new Date(value));
  return withTime ? `${text} UTC` : text;
}

export function formatMoney(minor: number, currency: string): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency", currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: minor % 100 ? 2 : 0, maximumFractionDigits: 2,
  }).format(minor / 100);
}

/** Only same-site paths may be used as a post-login destination. */
export function safeNext(next: unknown): string {
  return typeof next === "string" && /^\/(?![/\\])[^\s\\]*$/.test(next) ? next : "/dashboard";
}
