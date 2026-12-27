import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "@/components/app/auth-forms";

export const metadata: Metadata = { title: "Create account" };

export default function Register() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
      <RegisterForm />
      <p className="text-sm text-muted">By creating an account you accept the <Link href="/terms" className="text-foreground underline underline-offset-4">terms</Link> and <Link href="/privacy" className="text-foreground underline underline-offset-4">privacy policy</Link>.</p>
      <p className="text-sm text-muted">Already registered? <Link href="/login" className="text-foreground underline underline-offset-4">Log in</Link></p>
    </div>
  );
}
