import Link from "next/link";
import { Clock, Footprints, Play, RotateCcw } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getUserPerformanceSnapshots } from "@/lib/data/live";
import { exerciseById } from "@/lib/data/exercises";
import { getNextWorkout, getTodayWorkout } from "@/lib/data/default-plan";
import { chooseExerciseSubstitution } from "@/lib/training/calculations";

export default async function TodayPage() {
  const snapshots = await getUserPerformanceSnapshots();
  const today = new Date();
  const workout = getTodayWorkout(today);
  const nextWorkout = getNextWorkout(today);

  if (!workout) {
    return (
      <AppShell current="/today">
        <div className="space-y-4">
          <section className="rounded-lg border border-primary/20 bg-primary/[0.07] p-4">
            <div className="flex items-start gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
                <Footprints className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-black uppercase text-primary">Recovery Day</p>
                <h1 className="mt-1 text-3xl font-black">No Planned Gym</h1>
                <p className="mt-2 text-sm font-semibold leading-6 text-muted-foreground">
                  Weekends stay free unless you deliberately choose otherwise. Walk, play, stretch, or fully reset.
                </p>
              </div>
            </div>
          </section>

          <Card className="p-4">
            <p className="text-xs font-black uppercase text-muted-foreground">Next lift</p>
            <h2 className="mt-1 text-xl font-black">{nextWorkout.name}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{nextWorkout.focus}</p>
            <Link href={`/workout/${nextWorkout.id}`} className="mt-4 block">
              <Button size="lg" className="w-full">
                <Play className="h-5 w-5 fill-current" />
                Start {nextWorkout.name}
              </Button>
            </Link>
          </Card>

          <Card className="p-4">
            <p className="text-sm font-bold leading-6">
              Minimum useful action: 20-40 minutes easy walking. If you feel cooked, do nothing. That is still the plan.
            </p>
          </Card>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell current="/today">
      <div className="space-y-4">
        <section className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase text-primary">Today&apos;s Lift</p>
            <h1 className="mt-1 text-3xl font-black">{workout.name}</h1>
            <p className="text-sm font-semibold text-muted-foreground">{workout.focus}</p>
          </div>
          <Badge>{workout.estimatedMinutes} min</Badge>
        </section>

        <Link href={`/workout/${workout.id}`}>
          <Button size="lg" className="w-full">
            <Play className="h-5 w-5 fill-current" />
            Start Now
          </Button>
        </Link>

        <div className="space-y-3">
          {workout.exercises.map((planned, index) => {
            const exercise = exerciseById.get(planned.exerciseId);
            const snapshot = snapshots[planned.exerciseId];
            const swaps = chooseExerciseSubstitution(planned.exerciseId, 3, planned.backupExerciseIds);
            return (
              <Card key={planned.id} className="p-4">
                <div className="flex items-start gap-3">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-primary text-sm font-black text-primary-foreground">
                    {index + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-black leading-tight">{exercise?.name}</h2>
                    <p className="mt-1 text-xs font-semibold text-muted-foreground">
                      {exercise?.primaryMuscles.join(" / ")} · {planned.targetSets}x{planned.targetRepsMin}-{planned.targetRepsMax}
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  <Mini label="Prev" value={snapshot ? `${snapshot.lastWeightLb}x${snapshot.lastReps}` : "-"} />
                  <Mini label="Start" value={snapshot ? `${snapshot.lastWeightLb} lb` : "Auto"} />
                  <Mini label="Rest" value={planned.restLabel ?? `${planned.targetRestSeconds}s`} />
                </div>

                <div className="mt-3 rounded-md bg-white/[0.04] p-3">
                  <div className="flex items-center gap-2 text-xs font-black uppercase text-primary">
                    <RotateCcw className="h-4 w-4" />
                    Busy Gym Swap
                  </div>
                  <p className="mt-2 text-sm leading-5 text-muted-foreground">
                    {swaps.map((swap) => swap.exercise.name).join(" · ")}
                  </p>
                </div>

                {planned.notes ? (
                  <p className="mt-3 rounded-md border border-white/[0.08] px-3 py-2 text-sm leading-5 text-muted-foreground">
                    {planned.notes}
                  </p>
                ) : null}
              </Card>
            );
          })}
        </div>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <Clock className="h-5 w-5 text-primary" />
            <p className="text-sm font-bold leading-5">
              Lift first. Cardio after: {workout.cardio.minutes} min at RPE {workout.cardio.targetRpe}. {workout.cardio.notes}
            </p>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-white/[0.04] p-2">
      <p className="text-[10px] font-black uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-black">{value}</p>
    </div>
  );
}
