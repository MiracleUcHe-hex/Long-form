import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/app/auth-forms";
import { Alert } from "@/components/ui/feedback";
import { safeNext } from "@/lib/utils";

export const metadata: Metadata = { title: "Log in" };

export default async function Login({ searchParams }: PageProps<"/login">) {
  const { next, error } = await searchParams;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Log in</h1>
      {error === "link" && <Alert tone="bad" title="That link did not work">It may have expired or been used already. If you have confirmed your email, log in below.</Alert>}
      <LoginForm next={safeNext(next)} />
      <div className="flex justify-between text-sm text-muted">
        <Link href="/forgot-password" className="underline underline-offset-4 hover:text-foreground">Forgot password?</Link>
        <Link href="/register" className="underline underline-offset-4 hover:text-foreground">Create account</Link>
      </div>
    </div>
  );
}
