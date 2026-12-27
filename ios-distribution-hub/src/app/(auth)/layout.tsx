import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/app/logo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-4 py-10 sm:justify-center">
      <Link href="/" className="mb-10 w-fit" aria-label="iOS Distribution Hub home"><Logo /></Link>
      {children}
    </main>
  );
}
