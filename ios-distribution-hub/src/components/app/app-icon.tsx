import { Box } from "lucide-react";
import { cn } from "@/lib/utils";

export function AppIcon({ url, className }: { url?: string | null; className?: string }) {
  const box = cn("size-10 shrink-0 rounded-[22%] border border-border-strong", className);
  // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL; must not be cached by an optimizer
  if (url) return <img src={url} alt="" className={cn(box, "object-cover")} />;
  return <span aria-hidden className={cn(box, "grid place-items-center bg-raised text-subtle")}><Box className="size-1/2" /></span>;
}
