"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";
import { ApiForm, Field } from "@/components/app/api-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { api } from "@/lib/client-api";

type Look = Pick<ComponentProps<typeof Button>, "variant" | "size" | "disabled">;

/** Runs one API call when pressed. */
export function ActionButton({ action, method = "POST", body, success, children, ...look }: Look & {
  action: string; method?: string; body?: unknown; success: string; children: ReactNode;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    try {
      await api(action, method, body);
      toast.success(success);
      router.refresh();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Button {...look} disabled={busy || look.disabled} onClick={run}>
      {busy && <LoaderCircle className="animate-spin" />}
      {children}
    </Button>
  );
}

/** Like ActionButton, but asks first. `reason` adds a text field sent under that name. */
export function ConfirmButton({ action, method = "POST", body, success, title, description, confirm, reason, redirectTo, destructive = true, children, ...look }: Look & {
  action: string; method?: "POST" | "DELETE"; body?: Record<string, unknown>; success: string; title: string; description: ReactNode;
  confirm: string; reason?: { name: string; label: string }; redirectTo?: string; destructive?: boolean; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button {...look}>{children}</Button></DialogTrigger>
      <DialogContent title={title} description={description}>
        <ApiForm
          action={action} method={method as "POST"} submit={confirm} success={success} redirectTo={redirectTo} destructive={destructive}
          body={(data) => (body || reason ? { ...body, ...Object.fromEntries(data) } : undefined)}
          onSuccess={() => setOpen(false)}
        >
          {reason && <Field name={reason.name} label={reason.label}><Textarea maxLength={500} /></Field>}
        </ApiForm>
      </DialogContent>
    </Dialog>
  );
}
