"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Popover } from "radix-ui";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import { cn, formatDate } from "@/lib/utils";

interface Item { id: string; title: string; body: string; link: string | null; read_at: string | null; created_at: string }

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<{ notifications: Item[]; unread: number } | null>(null);
  const load = useCallback(() => api<{ notifications: Item[]; unread: number }>("/api/notifications").then(setState, () => {}), []);
  useEffect(() => {
    void load();
    const timer = setInterval(() => document.visibilityState === "visible" && load(), 30_000);
    return () => clearInterval(timer);
  }, [load]);

  async function markRead(id?: string) {
    await api("/api/notifications", "POST", { id }).catch(() => {});
    await load();
  }
  const unread = state?.unread ?? 0;
  return (
    <Popover.Root open={open} onOpenChange={(next) => { setOpen(next); if (next) void load(); }}>
      <Popover.Trigger aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} className="relative grid size-10 place-items-center rounded-md text-muted hover:bg-raised hover:text-foreground">
        <Bell className="size-4.5" />
        {unread > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-info px-1 text-[10px] font-semibold text-background">{unread > 9 ? "9+" : unread}</span>}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} collisionPadding={12} className="z-50 w-88 max-w-[calc(100vw-1.5rem)] rounded-lg border bg-surface">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <h2 className="text-sm font-semibold">Notifications</h2>
            {unread > 0 && <button className="text-xs text-muted hover:text-foreground" onClick={() => markRead()}>Mark all as read</button>}
          </div>
          <ul className="max-h-96 divide-y overflow-y-auto">
            {state?.notifications.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted">Nothing yet. Upload results, release changes and team news appear here.</li>}
            {!state && <li className="px-4 py-8 text-center text-sm text-muted">Loading…</li>}
            {state?.notifications.map((n) => (
              <li key={n.id}>
                <button className="flex w-full gap-3 px-4 py-3 text-left hover:bg-raised" onClick={() => { setOpen(false); if (!n.read_at) void markRead(n.id); if (n.link) router.push(n.link); }}>
                  <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-info")} />
                  <span className="min-w-0 text-sm">
                    <span className="block font-medium">{n.title}{!n.read_at && <span className="sr-only"> (unread)</span>}</span>
                    {n.body && <span className="line-clamp-2 text-muted">{n.body}</span>}
                    <span className="mt-0.5 block text-xs text-subtle">{formatDate(n.created_at, true)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Link href="/notifications" onClick={() => setOpen(false)} className="block border-t px-4 py-2.5 text-center text-sm text-muted hover:text-foreground">See all</Link>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
