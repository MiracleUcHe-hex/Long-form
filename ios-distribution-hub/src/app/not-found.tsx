import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 px-4">
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-muted">It may have been removed, or you may not have access to it.</p>
      <Button asChild><Link href="/dashboard">Go to your dashboard</Link></Button>
    </main>
  );
}
