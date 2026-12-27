import { Skeleton } from "@/components/ui/feedback";

export default function Loading() {
  return <div role="status" aria-label="Loading" className="mx-auto max-w-5xl space-y-4 p-6 md:p-8"><Skeleton className="h-7 w-48" /><Skeleton className="h-40" /><Skeleton className="h-64" /></div>;
}
