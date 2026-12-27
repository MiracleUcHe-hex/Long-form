"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-start justify-center gap-4 px-4">
      <h1 className="text-2xl font-semibold tracking-tight">This page could not be loaded</h1>
      <p className="text-muted">The problem is on our side. Try again in a moment.{error.digest && <> Reference: <code className="font-mono text-foreground">{error.digest}</code></>}</p>
      <Button onClick={() => window.location.reload()}>Try again</Button>
    </main>
  );
}
