import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "@/components/app/auth-forms";
import { Alert } from "@/components/ui/feedback";

export const metadata: Metadata = { title: "Reset password" };

export default async function Forgot({ searchParams }: PageProps<"/forgot-password">) {
  const { error } = await searchParams;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
      {error === "link" && <Alert tone="bad">That reset link has expired or was already used. Request a new one.</Alert>}
      <ForgotForm />
      <Link href="/login" className="text-sm text-muted underline underline-offset-4 hover:text-foreground">Back to log in</Link>
    </div>
  );
}
