import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const Table = ({ className, ...props }: ComponentProps<"table">) => (
  <div className="relative overflow-x-auto">
    <table className={cn("w-full text-left text-sm", className)} {...props} />
  </div>
);
export const Th = ({ className, ...props }: ComponentProps<"th">) => (
  <th scope="col" className={cn("whitespace-nowrap border-b px-4 py-2.5 text-xs font-medium text-muted first:sm:pl-5 last:sm:pr-5", className)} {...props} />
);
export const Td = ({ className, ...props }: ComponentProps<"td">) => (
  <td className={cn("border-b px-4 py-3 align-middle first:sm:pl-5 last:sm:pr-5 [tr:last-child>&]:border-b-0", className)} {...props} />
);
