import { Check, X } from "lucide-react";
import type { Enums } from "@/lib/database.types";
import { cn } from "@/lib/utils";

const STEPS = ["Build", "Validated", "Submitted", "In review", "Approved", "Available"];
/** How many steps are complete for each status. */
const DONE: Record<Enums<"distribution_status">, number> = {
  draft: 0, uploaded: 1, validating: 1, ready_for_submission: 2, submitted: 3, in_review: 3, approved: 5, available: 6, rejected: 3, failed: 1,
};

/** The path of a release. Steps after "Validated" fill in only when Apple reports them. */
export function ReleaseTrack({ status }: { status: Enums<"distribution_status"> }) {
  const done = DONE[status];
  const stopped = status === "rejected" || status === "failed";
  return (
    <ol className="grid grid-cols-3 gap-y-5 sm:grid-cols-6">
      {STEPS.map((step, i) => {
        const complete = i < done;
        const current = i === done;
        const byApple = i >= 2;
        return (
          <li key={step} aria-current={current ? "step" : undefined}>
            <div className="flex items-center">
              <span className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full border text-background",
                complete ? (byApple ? "border-ok bg-ok" : "border-foreground bg-foreground") : current && stopped ? "border-bad bg-bad" : current ? "border-foreground" : "border-border-strong",
              )}>
                {complete ? <Check className="size-3.5" strokeWidth={3} /> : current && stopped ? <X className="size-3.5" strokeWidth={3} /> : current ? <span className="size-2 rounded-full bg-foreground" /> : null}
              </span>
              <span className={cn("h-px flex-1", i === STEPS.length - 1 && "invisible", i + 1 < done ? "bg-foreground/50" : "bg-border-strong")} />
            </div>
            <p className={cn("mt-2 pr-2 text-xs", complete || current ? "text-foreground" : "text-subtle")}>{step}</p>
          </li>
        );
      })}
    </ol>
  );
}
