import Link from "next/link";
import { ActionButton } from "@/components/app/action-button";
import { PageHeader, Pager, PAGE_SIZE, pageRange } from "@/components/app/page";
import { Workspace } from "@/components/app/workspace";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { must } from "@/lib/errors";
import { requireProfile } from "@/lib/session";
import { userDb } from "@/lib/supabase/server";
import { cn, formatDate } from "@/lib/utils";

export default async function Notifications({ searchParams }: PageProps<"/notifications">) {
  await requireProfile();
  const { page, from, to } = pageRange((await searchParams).page);
  const rows = must(await (await userDb()).from("notifications").select("*").order("created_at", { ascending: false }).range(from, to));
  return (
    <Workspace>
      <PageHeader title="Notifications" action={rows.some((n) => !n.read_at) && <ActionButton variant="outline" action="/api/notifications" body={{}} success="All marked as read">Mark all as read</ActionButton>} />
      <Card className="divide-y">
        {rows.length === 0 && <EmptyState title="No notifications yet">Upload results, release changes and team news appear here.</EmptyState>}
        {rows.slice(0, PAGE_SIZE).map((n) => (
          <Link key={n.id} href={n.link ?? "/notifications"} className="flex gap-3 px-5 py-4 text-sm hover:bg-raised">
            <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-info")} />
            <span className="min-w-0"><span className="block font-medium">{n.title}</span><span className="block text-muted">{n.body}</span><span className="mt-1 block text-xs text-subtle">{formatDate(n.created_at, true)}</span></span>
          </Link>
        ))}
      </Card>
      <Pager page={page} hasMore={rows.length > PAGE_SIZE} path="/notifications" />
    </Workspace>
  );
}
