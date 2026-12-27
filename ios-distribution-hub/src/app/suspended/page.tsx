import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/app/logout-button";
import { getProfile } from "@/lib/session";

export default async function Suspended() {
  const profile = await getProfile();
  if (!profile?.suspended_at) redirect("/dashboard");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 px-4">
      <h1 className="text-2xl font-semibold tracking-tight">Your account is suspended</h1>
      <p className="text-muted">You cannot use the platform while your account is suspended. Contact the platform operator if you think this is a mistake.</p>
      <LogoutButton />
    </main>
  );
}
