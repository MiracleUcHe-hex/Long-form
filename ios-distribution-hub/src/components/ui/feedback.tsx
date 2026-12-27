import { CircleAlert, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const ALERT = { info: [Info, "text-info"], warn: [TriangleAlert, "text-warn"], bad: [CircleAlert, "text-bad"] } as const;

export function Alert({ tone = "info", title, children, action }: { tone?: keyof typeof ALERT; title?: string; children?: ReactNode; action?: ReactNode }) {
  const [Icon, color] = ALERT[tone];
  return (
    <div role={tone === "bad" ? "alert" : "status"} className="flex gap-3 rounded-lg border bg-surface p-4 text-sm">
      <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", color)} />
      <div className="min-w-0 flex-1 space-y-1">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className="text-muted">{children}</div>}
        {action && <div className="pt-2">{action}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="px-6 py-12 text-center">
      <h3 className="text-sm font-medium">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted">{children}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export const Skeleton = ({ className }: { className?: string }) => <div className={cn("animate-pulse rounded-md bg-raised", className)} />;

export function Meter({ label, used, max, format = String }: { label: string; used: number; max: number; format?: (n: number) => string }) {
  const percent = Math.min(100, (used / max) * 100);
  return (
    <div>
      <div className="mb-1.5 flex justify-between gap-3 text-sm">
        <span className="text-muted">{label}</span>
        <span className="tabular-nums">{format(used)} of {format(max)}</span>
      </div>
      <div role="meter" aria-label={label} aria-valuenow={used} aria-valuemin={0} aria-valuemax={max} className="h-1.5 overflow-hidden rounded-full bg-raised">
        <div className={cn("h-full rounded-full", percent >= 90 ? "bg-warn" : "bg-foreground/70")} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
