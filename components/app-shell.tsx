import Link from "next/link";
import { VizGrindMark } from "@/components/brand-logo";
import { MobileNav } from "@/components/mobile-nav";

export function AppShell({ children, current = "" }: { children: React.ReactNode; current?: string }) {
  return (
    <div className="min-h-screen pb-24">
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-background/[0.82] backdrop-blur-xl">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3">
          <Link href="/dashboard" className="flex items-center gap-2" aria-label="VizGrind dashboard">
            <VizGrindMark className="h-10 w-10 drop-shadow-[0_0_18px_rgba(255,90,31,0.28)]" />
            <span>
              <span className="block text-lg font-black leading-none">VizGrind</span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Private training OS
              </span>
            </span>
          </Link>
          <Link
            href="/today"
            className="tap-target inline-flex touch-manipulation items-center rounded-md bg-primary px-3 py-2 text-xs font-black text-primary-foreground transition active:scale-[0.97]"
          >
            Lift
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-md px-4 py-4">{children}</main>

      <MobileNav current={current} />
    </div>
  );
}

export function Motto() {
  return (
    <p className="text-balance text-xs font-semibold leading-5 text-muted-foreground">
      vision earns the right to grind and the grind earns the vision.
    </p>
  );
}
