import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const field =
  "w-full rounded-md border border-border-strong bg-background px-3 text-sm placeholder:text-subtle disabled:opacity-50 aria-invalid:border-bad";

export const Input = ({ className, ...props }: ComponentProps<"input">) => (
  <input className={cn(field, "h-10", className)} {...props} />
);
export const Textarea = ({ className, ...props }: ComponentProps<"textarea">) => (
  <textarea className={cn(field, "min-h-24 py-2", className)} {...props} />
);
export const Select = ({ className, ...props }: ComponentProps<"select">) => (
  <select className={cn(field, "h-10 pr-8", className)} {...props} />
);
export const Label = ({ className, ...props }: ComponentProps<"label">) => (
  <label className={cn("text-sm font-medium", className)} {...props} />
);
