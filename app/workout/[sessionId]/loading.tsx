import { Card } from "@/components/ui/card";

export default function Loading() {
  return (
    <main className="safe-top mx-auto min-h-screen max-w-md px-4 pb-6" aria-busy="true" aria-live="polite">
      <div className="space-y-4">
        <Card className="space-y-4 p-4">
          <div className="h-3 w-1/3 animate-pulse rounded-sm bg-white/[0.08]" />
          <div className="h-8 w-4/5 animate-pulse rounded-sm bg-white/[0.1]" />
          <div className="grid grid-cols-3 gap-2">
            <div className="h-14 animate-pulse rounded-md bg-white/[0.05]" />
            <div className="h-14 animate-pulse rounded-md bg-white/[0.05]" />
            <div className="h-14 animate-pulse rounded-md bg-white/[0.05]" />
          </div>
        </Card>
        <Card className="h-56 animate-pulse p-4" />
      </div>
    </main>
  );
}
