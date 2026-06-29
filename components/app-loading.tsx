import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";

export function AppRouteLoading({
  current,
  eyebrow,
  title,
}: {
  current: string;
  eyebrow: string;
  title: string;
}) {
  return (
    <AppShell current={current}>
      <div className="space-y-4" aria-busy="true" aria-live="polite">
        <section>
          <p className="text-xs font-black uppercase text-primary">{eyebrow}</p>
          <h1 className="mt-1 text-3xl font-black">{title}</h1>
          <div className="mt-3 h-4 w-4/5 animate-pulse rounded-sm bg-white/[0.08]" />
        </section>
        <div className="grid grid-cols-2 gap-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <Card className="space-y-3 p-4">
          <div className="h-4 w-2/5 animate-pulse rounded-sm bg-white/[0.1]" />
          <div className="h-24 animate-pulse rounded-md bg-white/[0.05]" />
        </Card>
        <Card className="space-y-3 p-4">
          <div className="h-4 w-1/2 animate-pulse rounded-sm bg-white/[0.1]" />
          <div className="h-4 w-full animate-pulse rounded-sm bg-white/[0.06]" />
          <div className="h-4 w-3/4 animate-pulse rounded-sm bg-white/[0.06]" />
        </Card>
      </div>
    </AppShell>
  );
}

function SkeletonCard() {
  return (
    <Card className="space-y-3 p-3">
      <div className="h-3 w-2/5 animate-pulse rounded-sm bg-white/[0.08]" />
      <div className="h-8 w-3/5 animate-pulse rounded-sm bg-white/[0.1]" />
      <div className="h-3 w-4/5 animate-pulse rounded-sm bg-white/[0.06]" />
    </Card>
  );
}
