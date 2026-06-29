import * as React from "react";
import { cn } from "@/lib/utils";

export function Badge({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] font-bold uppercase leading-none text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}
