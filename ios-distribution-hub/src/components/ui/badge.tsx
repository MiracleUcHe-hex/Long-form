import type { Tone } from "@/lib/status";
import { cn } from "@/lib/utils";

const DOT: Record<Tone, string> = { neutral: "bg-subtle", info: "bg-info", ok: "bg-ok", warn: "bg-warn", bad: "bg-bad" };

/** Status is always a word plus a dot, never colour alone. */
export function StatusBadge({ label, tone, className }: { label: string; tone: Tone; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium", className)}>
      <span aria-hidden className={cn("size-1.5 rounded-full", DOT[tone])} />
      {label}
    </span>
  );
}
