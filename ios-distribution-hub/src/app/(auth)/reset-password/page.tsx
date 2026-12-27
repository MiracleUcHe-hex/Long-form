import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ResetForm } from "@/components/app/auth-forms";
import { RECOVERY_COOKIE } from "@/lib/recovery";
import { getProfile } from "@/lib/session";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function Reset() {
  const profile = await getProfile();
  if (!profile || (await cookies()).get(RECOVERY_COOKIE)?.value !== profile.id) redirect("/forgot-password?error=link");
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Choose a new password</h1>
      <ResetForm />
    </div>
  );
}
