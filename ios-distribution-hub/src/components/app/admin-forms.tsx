"use client";

import { useState } from "react";
import { ApiForm, Field } from "@/components/app/api-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import type { Tables } from "@/lib/database.types";

const MB = 1024 * 1024;
const number = (data: FormData, key: string, factor = 1) => Math.round(Number(data.get(key)) * factor);

export function PlanButton({ plan }: { plan?: Tables<"plans"> }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size={plan ? "sm" : "default"} variant={plan ? "outline" : "default"}>{plan ? "Edit" : "New plan"}</Button></DialogTrigger>
      <DialogContent title={plan ? `Edit ${plan.name}` : "New plan"} description="Limits change immediately for everyone on the plan. Paystack decides what existing subscribers are charged, so change the price there too.">
        <ApiForm action={plan ? `/api/admin/plans/${plan.id}` : "/api/admin/plans"} method={plan ? "PUT" : "POST"} submit="Save plan" success="Plan saved" onSuccess={() => setOpen(false)}
          body={(data) => ({
            code: plan?.code ?? data.get("code"), name: data.get("name"), description: data.get("description"), currency: String(data.get("currency")).toUpperCase(),
            billing_interval: data.get("billing_interval"), paystack_plan_code: data.get("paystack_plan_code"),
            price_minor: number(data, "price_minor", 100), max_applications: number(data, "max_applications"), max_members: number(data, "max_members"),
            max_storage_bytes: number(data, "max_storage_bytes", MB), max_upload_bytes: number(data, "max_upload_bytes", MB), sort_order: number(data, "sort_order"),
            features: String(data.get("features")).split("\n").map((f) => f.trim()).filter(Boolean), is_active: data.get("is_active") === "on",
          })}>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Name" name="name"><Input defaultValue={plan?.name} /></Field>
            <Field label="Code" name="code"><Input defaultValue={plan?.code} disabled={Boolean(plan)} /></Field>
            <Field label="Price" name="price_minor"><Input type="number" min={0} step="0.01" defaultValue={(plan?.price_minor ?? 0) / 100} /></Field>
            <Field label="Currency" name="currency"><Input defaultValue={plan?.currency ?? "NGN"} maxLength={3} /></Field>
            <Field label="Billed" name="billing_interval"><Select defaultValue={plan?.billing_interval ?? "monthly"}><option value="monthly">Monthly</option><option value="annually">Annually</option></Select></Field>
            <Field label="Paystack plan code" name="paystack_plan_code"><Input defaultValue={plan?.paystack_plan_code ?? ""} placeholder="PLN_…" /></Field>
            <Field label="Applications" name="max_applications"><Input type="number" min={1} defaultValue={plan?.max_applications ?? 1} /></Field>
            <Field label="Members" name="max_members"><Input type="number" min={1} defaultValue={plan?.max_members ?? 1} /></Field>
            <Field label="Storage (MB)" name="max_storage_bytes"><Input type="number" min={1} defaultValue={(plan?.max_storage_bytes ?? 500 * MB) / MB} /></Field>
            <Field label="Largest build (MB)" name="max_upload_bytes"><Input type="number" min={1} defaultValue={(plan?.max_upload_bytes ?? 50 * MB) / MB} /></Field>
            <Field label="Position" name="sort_order"><Input type="number" min={0} defaultValue={plan?.sort_order ?? 0} /></Field>
            <Label className="flex items-center gap-2 self-end pb-2.5"><input type="checkbox" name="is_active" defaultChecked={plan?.is_active ?? true} className="size-4 accent-foreground" /> Offered to customers</Label>
          </div>
          <Field label="Description" name="description"><Input defaultValue={plan?.description} /></Field>
          <Field label="Features" name="features" hint="One per line."><Textarea defaultValue={plan?.features.join("\n")} /></Field>
        </ApiForm>
      </DialogContent>
    </Dialog>
  );
}

export function AssignPlanButton({ orgId, plans, current }: { orgId: string; plans: { id: string; name: string; price_minor: number }[]; current: string }) {
  const [open, setOpen] = useState(false);
  const [planId, setPlanId] = useState(current);
  const paid = (plans.find((p) => p.id === planId)?.price_minor ?? 0) > 0;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline">Assign plan</Button></DialogTrigger>
      <DialogContent title="Assign a plan" description="Gives access without charging. Recorded in the audit log.">
        <ApiForm action={`/api/admin/orgs/${orgId}/subscription`} submit="Assign plan" success="Plan assigned" body={(data) => ({ plan_id: data.get("plan_id"), until: data.get("until") || null })} onSuccess={() => setOpen(false)}>
          <Field label="Plan" name="plan_id"><Select value={planId} onChange={(e) => setPlanId(e.target.value)}>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
          {paid && <Field label="Until" name="until"><Input type="date" /></Field>}
        </ApiForm>
      </DialogContent>
    </Dialog>
  );
}
