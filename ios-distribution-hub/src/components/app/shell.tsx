"use client";

import { Activity, AppWindow, Building2, ClipboardList, CreditCard, LayoutDashboard, Menu, Package, Plug, Rocket, Settings, Shield, Tags, Upload, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { LogoutButton } from "@/components/app/logout-button";
import { Logo } from "@/components/app/logo";
import { NotificationBell } from "@/components/app/notification-bell";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const ICONS = { Activity, AppWindow, Building2, ClipboardList, CreditCard, LayoutDashboard, Package, Plug, Rocket, Settings, Shield, Tags, Upload, Users };
export type NavItem = { label: string; href: string; icon: keyof typeof ICONS };

export function Shell({ nav, orgs, current, isAdmin, user, children }: {
  nav: NavItem[];
  orgs: { id: string; name: string }[];
  current: string | "admin" | null;
  isAdmin: boolean;
  user: { name: string; email: string };
  children: ReactNode;
}) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const menu = (
    <div className="flex h-full flex-col gap-5">
      <Select aria-label="Workspace" value={current ?? ""} className="h-9 bg-raised" onChange={(e) => {
        setOpen(false);
        router.push(e.target.value === "new" ? "/onboarding" : e.target.value === "admin" ? "/admin" : `/org/${e.target.value}`);
      }}>
        {current === null && <option value="">Choose a workspace</option>}
        {orgs.map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}
        {isAdmin && <option value="admin">Administration</option>}
        <option value="new">New organization…</option>
      </Select>
      {nav.length > 0 && (
        <nav aria-label="Workspace" className="space-y-0.5">
          {nav.map(({ label, href, icon }, i) => {
            const Icon = ICONS[icon];
            const active = i === 0 ? path === href : path === href || path.startsWith(`${href}/`);
            return (
              <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined}
                className={cn("flex items-center gap-2.5 rounded-md px-2.5 py-2.5 text-sm md:py-1.5", active ? "bg-raised font-medium text-foreground" : "text-muted hover:text-foreground")}>
                <Icon aria-hidden className="size-4" />{label}
              </Link>
            );
          })}
        </nav>
      )}
      <div className="mt-auto space-y-1 border-t pt-4">
        <Link href="/account" onClick={() => setOpen(false)} className="block rounded-md px-2.5 py-1.5 hover:bg-raised">
          <span className="block truncate text-sm">{user.name || user.email}</span>
          <span className="block text-xs text-muted">Account settings</span>
        </Link>
        <LogoutButton className="w-full justify-start px-2.5" />
      </div>
    </div>
  );

  return (
    <div className="md:grid md:grid-cols-[15rem_1fr]">
      <a href="#content" className="sr-only z-50 bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed">Skip to content</a>
      <aside className="sticky top-0 hidden h-dvh flex-col gap-5 overflow-y-auto border-r p-4 md:flex">
        <Link href="/dashboard" className="px-1"><Logo /></Link>
        <div className="min-h-0 flex-1">{menu}</div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background px-4 md:justify-end md:px-8">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger aria-label="Open menu" className="-ml-2 grid size-10 place-items-center rounded-md md:hidden"><Menu className="size-5" /></DialogTrigger>
            <DialogContent side="left" title="Menu"><div className="h-[calc(100%-3rem)]">{menu}</div></DialogContent>
          </Dialog>
          <Link href="/dashboard" className="mr-auto md:hidden"><Logo /></Link>
          <NotificationBell />
        </header>
        <main id="content" className="mx-auto max-w-5xl px-4 pb-[max(4rem,env(safe-area-inset-bottom))] pt-6 md:px-8 md:pt-8">{children}</main>
      </div>
    </div>
  );
}
