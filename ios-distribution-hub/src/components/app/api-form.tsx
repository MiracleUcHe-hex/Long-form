"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useContext, useId, useState, type FormEvent, type ReactElement, type ReactNode, cloneElement } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";
import { api, ClientError } from "@/lib/client-api";

const Errors = createContext<Record<string, string>>({});

interface Props<T> {
  action: string;
  method?: "POST" | "PUT" | "PATCH";
  children: ReactNode;
  submit: string;
  /** Turns the form into the request body. Defaults to a plain object of its fields. */
  body?: (data: FormData) => unknown | Promise<unknown>;
  onSuccess?: (result: T) => void;
  success?: string;
  redirectTo?: string;
  destructive?: boolean;
  fullWidth?: boolean;
  disabled?: boolean;
}

/** A form that posts JSON to our API, shows field and form errors, and guards against double submits. */
export function ApiForm<T = unknown>({ action, method = "POST", children, submit, body, onSuccess, success, redirectTo, destructive, fullWidth, disabled }: Props<T>) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ClientError | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const result = await api<T>(action, method, body ? await body(data) : Object.fromEntries(data));
      if (success) toast.success(success);
      onSuccess?.(result);
      if (redirectTo) router.push(redirectTo);
      router.refresh();
    } catch (e) {
      setError(e instanceof ClientError ? e : new ClientError((e as Error).message, "CLIENT"));
    } finally {
      setBusy(false);
    }
  }

  const fields = error?.fields ?? {};
  return (
    // method="post": if someone submits before hydration, passwords must not end up in the URL.
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-4">
      <Errors value={fields}>{children}</Errors>
      {error && Object.keys(fields).length === 0 && <p role="alert" className="text-sm text-bad">{error.message}</p>}
      <Button type="submit" disabled={busy || disabled} variant={destructive ? "destructive" : "default"} className={fullWidth ? "w-full" : undefined}>
        {busy && <LoaderCircle className="animate-spin" />}
        {submit}
      </Button>
    </form>
  );
}

/** Label, hint and error for one control; wires up the accessibility attributes. */
export function Field({ label, name, hint, children }: { label: string; name: string; hint?: ReactNode; children: ReactElement<Record<string, unknown>> }) {
  const id = useId();
  const error = useContext(Errors)[name];
  const note = error ?? hint;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {cloneElement(children, { id, name, "aria-invalid": error ? true : undefined, "aria-describedby": note ? `${id}-note` : undefined })}
      {note && <p id={`${id}-note`} className={error ? "text-sm text-bad" : "text-sm text-muted"}>{note}</p>}
    </div>
  );
}
