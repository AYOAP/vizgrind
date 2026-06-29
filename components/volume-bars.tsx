import { weeklyTargets } from "@/lib/data/default-plan";
import type { VolumeKey } from "@/lib/data/live";
import { cn } from "@/lib/utils";

const display = [
  ["chest", "Chest"],
  ["back", "Back"],
  ["side_delts", "Side delts"],
  ["rear_delts", "Rear delts"],
  ["triceps", "Triceps"],
  ["biceps", "Biceps"],
  ["quads", "Quads"],
  ["hamstrings", "Hams"],
] satisfies Array<[VolumeKey, string]>;

export function VolumeBars({ sets }: { sets: Record<VolumeKey, number> }) {
  return (
    <div className="space-y-3">
      {display.map(([key, label]) => {
        const completed = sets[key] ?? 0;
        const target = weeklyTargets[key];
        const percent = Math.min(100, Math.round((completed / target.max) * 100));
        const onTarget = completed >= target.min;
        return (
          <div key={key} className="grid grid-cols-[5.2rem_1fr_2.5rem] items-center gap-2">
            <span className="text-xs font-bold text-muted-foreground">{label}</span>
            <div className="h-2 overflow-hidden rounded-sm bg-white/[0.08]">
              <div
                className={cn("h-full rounded-sm", onTarget ? "bg-primary" : "bg-[#ff8a2a]/60")}
                style={{ width: `${percent}%` }}
              />
            </div>
            <span className="text-right text-xs font-black">{completed}/{target.max}</span>
          </div>
        );
      })}
    </div>
  );
}
