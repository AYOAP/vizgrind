import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { defaultWorkouts, weeklyTargets } from "@/lib/data/default-plan";
import { exerciseById } from "@/lib/data/exercises";

export default function PlanPage() {
  return (
    <AppShell current="/plan">
      <div className="space-y-4">
        <section>
          <p className="text-xs font-black uppercase text-primary">Plan</p>
          <h1 className="mt-1 text-3xl font-black">6-Week Athletic Aesthetic</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Upper/lower hybrid, stable anchors, straight sets, ranked busy-gym backups, and cardio after lifting.
          </p>
        </section>

        {defaultWorkouts.map((workout) => (
          <Card key={workout.id} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-black">{workout.name}</h2>
                <p className="text-sm text-muted-foreground">{workout.focus}</p>
              </div>
              <Badge>Day {workout.dayOfWeek}</Badge>
            </div>
            <div className="mt-3 space-y-2">
              {workout.exercises.map((planned) => {
                const exercise = exerciseById.get(planned.exerciseId);
                return (
                  <div key={planned.id} className="flex items-center justify-between gap-3 rounded-md bg-white/[0.04] px-3 py-2">
                    <span className="text-sm font-bold">{exercise?.name}</span>
                    <span className="shrink-0 text-xs font-black text-muted-foreground">
                      {planned.targetSets}x{planned.targetRepsMin}-{planned.targetRepsMax} · {planned.restLabel}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 rounded-md bg-primary/[0.07] px-3 py-2 text-sm font-bold leading-5 text-primary">
              Cardio: {workout.cardio.minutes} min at RPE {workout.cardio.targetRpe}
            </p>
          </Card>
        ))}

        <Card className="p-4">
          <h2 className="text-lg font-black">Weekly Targets</h2>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {Object.entries(weeklyTargets).map(([muscle, target]) => (
              <div key={muscle} className="rounded-md bg-white/[0.04] p-3">
                <p className="text-xs font-black uppercase text-muted-foreground">{muscle.replace("_", " ")}</p>
                <p className="mt-1 text-lg font-black">{target.min}-{target.max}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
