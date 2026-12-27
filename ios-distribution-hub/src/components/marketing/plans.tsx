import { Check } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { serviceDb } from "@/lib/supabase/service";
import { cn, formatBytes, formatMoney } from "@/lib/utils";

/** Live plans from the database: prices and limits are edited in the admin dashboard, not here. */
export async function Plans() {
  const { data: plans } = await serviceDb().from("plans").select("*").eq("is_active", true).order("sort_order");
  if (!plans?.length) return <EmptyState title="Plans are unavailable">Pricing could not be loaded. Refresh the page to try again.</EmptyState>;
  return (
    <div className={cn("grid overflow-hidden rounded-lg border max-md:divide-y md:divide-x", plans.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3")}>
      {plans.map((plan) => (
        <div key={plan.id} className="flex flex-col bg-surface p-6">
          <h3 className="font-semibold">{plan.name}</h3>
          <p className="mt-1 min-h-10 text-sm text-muted">{plan.description}</p>
          <p className="mt-5">
            <span className="text-3xl font-semibold tracking-tight tabular-nums">{formatMoney(plan.price_minor, plan.currency)}</span>
            {plan.price_minor > 0 && <span className="text-sm text-muted"> per {plan.billing_interval === "monthly" ? "month" : "year"}</span>}
          </p>
          <ul className="mb-6 mt-5 space-y-2 text-sm">
            {[
              `${plan.max_applications} ${plan.max_applications === 1 ? "application" : "applications"}`,
              `${plan.max_members} team members`,
              `${formatBytes(plan.max_storage_bytes)} build storage`,
              ...plan.features,
            ].map((feature) => (
              <li key={feature} className="flex gap-2"><Check aria-hidden className="mt-0.5 size-4 shrink-0 text-subtle" />{feature}</li>
            ))}
          </ul>
          <Button asChild variant={plan.price_minor === 0 ? "default" : "outline"} className="mt-auto"><Link href="/register">{plan.price_minor === 0 ? "Create account" : `Start with ${plan.name}`}</Link></Button>
        </div>
      ))}
    </div>
  );
}
