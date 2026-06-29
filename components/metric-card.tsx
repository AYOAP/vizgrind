import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function MetricCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "orange" | "danger";
}) {
  return (
    <Card
      className={cn(
        "p-3",
        tone === "orange" && "border-primary/25 bg-primary/[0.07]",
        tone === "danger" && "border-red-500/30 bg-red-500/[0.07]",
      )}
    >
      <p className="text-[11px] font-bold uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-black leading-none">{value}</p>
      {hint ? <p className="mt-2 text-xs leading-4 text-muted-foreground">{hint}</p> : null}
    </Card>
  );
}
