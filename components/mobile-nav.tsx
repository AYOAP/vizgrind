"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { BarChart3, Dumbbell, History, Home, Settings, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/today", label: "Today", icon: Dumbbell },
  { href: "/plan", label: "Plan", icon: BarChart3 },
  { href: "/history", label: "History", icon: History },
  { href: "/insights", label: "Coach", icon: Sparkles },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function MobileNav({ current = "" }: { current?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const activePath = current || pathname;
  const visiblePendingHref = pendingHref === pathname ? null : pendingHref;

  function prefetch(href: string) {
    router.prefetch(href);
  }

  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-[#07090d]/[0.94] pt-2 backdrop-blur-xl">
      {visiblePendingHref ? <div className="absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-primary/20"><div className="h-full w-1/2 animate-[vizgrind-progress_900ms_ease-in-out_infinite] bg-primary" /></div> : null}
      <div className="mx-auto grid max-w-md grid-cols-6 px-2">
        {nav.map((item) => {
          const Icon = item.icon;
          const active = activePath === item.href;
          const pending = visiblePendingHref === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              onClick={() => {
                if (!active) setPendingHref(item.href);
              }}
              onFocus={() => prefetch(item.href)}
              onPointerEnter={() => prefetch(item.href)}
              onTouchStart={() => prefetch(item.href)}
              className={cn(
                "tap-target flex touch-manipulation flex-col items-center justify-center gap-1 rounded-md px-1 py-2 text-[10px] font-bold text-muted-foreground transition active:scale-[0.97]",
                active && "bg-primary/[0.12] text-primary",
                pending && "text-primary",
              )}
            >
              <Icon className={cn("h-5 w-5", pending && "animate-pulse")} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
