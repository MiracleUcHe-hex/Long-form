"use client";

import { X } from "lucide-react";
import { Dialog as Primitive } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const Dialog = Primitive.Root;
export const DialogTrigger = Primitive.Trigger;
export const DialogClose = Primitive.Close;

export function DialogContent({ title, description, children, side }: { title: string; description?: ReactNode; children?: ReactNode; side?: "left" }) {
  return (
    <Primitive.Portal>
      <Primitive.Overlay className="fixed inset-0 z-40 bg-black/70" />
      <Primitive.Content
        aria-describedby={description ? undefined : ""}
        className={cn(
          "fixed z-50 overflow-y-auto border bg-surface p-5 outline-none",
          side === "left"
            ? "inset-y-0 left-0 w-72 max-w-[85vw] border-y-0 border-l-0 pt-[max(1.25rem,env(safe-area-inset-top))]"
            : "left-1/2 top-1/2 max-h-[85dvh] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg",
        )}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <Primitive.Title className="font-semibold">{title}</Primitive.Title>
            {description && <Primitive.Description className="mt-1 text-sm text-muted">{description}</Primitive.Description>}
          </div>
          <Primitive.Close aria-label="Close" className="-m-2 rounded-md p-2 text-muted hover:text-foreground"><X className="size-4" /></Primitive.Close>
        </div>
        {children}
      </Primitive.Content>
    </Primitive.Portal>
  );
}
