import { Menu } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/app/logo";
import { Button } from "@/components/ui/button";
import { getProfile } from "@/lib/session";

const LINKS = [["Features", "/features"], ["Pricing", "/pricing"], ["Documentation", "/docs"]];

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const profile = await getProfile();
  const account = profile
    ? [["Open dashboard", "/dashboard"]]
    : [["Log in", "/login"], ["Create account", "/register"]];
  return (
    <>
      <header className="sticky top-0 z-30 border-b bg-background/95">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-8 px-4 sm:px-6">
          <Link href="/" aria-label="iOS Distribution Hub home"><Logo /></Link>
          <nav aria-label="Main" className="hidden gap-6 text-sm text-muted md:flex">
            {LINKS.map(([label, href]) => <Link key={href} href={href} className="hover:text-foreground">{label}</Link>)}
          </nav>
          <div className="ml-auto hidden gap-2 md:flex">
            {account.map(([label, href], i) => (
              <Button key={href} asChild size="sm" variant={i === account.length - 1 ? "default" : "ghost"}><Link href={href}>{label}</Link></Button>
            ))}
          </div>
          <details className="group relative ml-auto md:hidden">
            <summary aria-label="Menu" className="-mr-2 grid size-10 list-none place-items-center rounded-md [&::-webkit-details-marker]:hidden"><Menu className="size-5" /></summary>
            <nav aria-label="Main" className="absolute right-0 top-12 w-56 rounded-lg border bg-surface p-2">
              {[...LINKS, ...account].map(([label, href]) => <a key={href} href={href} className="block rounded-md px-3 py-2.5 text-sm hover:bg-raised">{label}</a>)}
            </nav>
          </details>
        </div>
      </header>
      <main>{children}</main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 text-sm text-muted sm:px-6 md:flex-row md:items-start md:justify-between">
          <div className="max-w-md space-y-2">
            <Logo />
            <p>Independent software. Not affiliated with or endorsed by Apple Inc. App Store, App Store Connect, TestFlight and Apple Business Manager are services of Apple Inc.</p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-2">
            {[...LINKS, ["Log in", "/login"], ["Terms of service", "/terms"], ["Privacy policy", "/privacy"]].map(([label, href]) => (
              <Link key={href} href={href} className="hover:text-foreground">{label}</Link>
            ))}
          </nav>
        </div>
      </footer>
    </>
  );
}
