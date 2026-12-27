"use client";

import { useRef, useState } from "react";
import { ActionButton } from "@/components/app/action-button";
import { ApiForm, Field } from "@/components/app/api-form";
import { Alert } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";

const EmailField = () => <Field label="Email" name="email"><Input type="email" autoComplete="email" inputMode="email" autoCapitalize="none" required /></Field>;

export function LoginForm({ next }: { next: string }) {
  return (
    // A full navigation, so every cached page is dropped when the user changes.
    <ApiForm action="/api/auth/login" submit="Log in" fullWidth onSuccess={() => window.location.assign(next)}>
      <EmailField />
      <Field label="Password" name="password"><Input type="password" autoComplete="current-password" required /></Field>
    </ApiForm>
  );
}

export function RegisterForm() {
  const [email, setEmail] = useState("");
  const address = useRef("");
  if (email) {
    return (
      <Alert title="Check your inbox" action={<ActionButton size="sm" variant="outline" action="/api/auth/resend" body={{ email }} success="If the address needs confirming, a new link is on its way.">Send it again</ActionButton>}>
        We sent a confirmation link to {email}. Open it to finish creating your account.
      </Alert>
    );
  }
  return (
    <ApiForm action="/api/auth/register" submit="Create account" fullWidth
      body={(data) => { address.current = String(data.get("email")); return Object.fromEntries(data); }}
      onSuccess={() => setEmail(address.current)}>
      <Field label="Full name" name="full_name"><Input autoComplete="name" required /></Field>
      <EmailField />
      <Field label="Password" name="password" hint="At least 10 characters."><Input type="password" autoComplete="new-password" required /></Field>
    </ApiForm>
  );
}

export function ForgotForm() {
  const [sent, setSent] = useState(false);
  if (sent) return <Alert title="Check your inbox">If that address has an account, a reset link is on its way. It expires in one hour.</Alert>;
  return <ApiForm action="/api/auth/forgot-password" submit="Send reset link" fullWidth onSuccess={() => setSent(true)}><EmailField /></ApiForm>;
}

export function ResetForm() {
  return (
    <ApiForm action="/api/auth/reset-password" submit="Save new password" fullWidth success="Password changed" redirectTo="/dashboard">
      <Field label="New password" name="password" hint="At least 10 characters. Your other sessions will be signed out."><Input type="password" autoComplete="new-password" required /></Field>
    </ApiForm>
  );
}
