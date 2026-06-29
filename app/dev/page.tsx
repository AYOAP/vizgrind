import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { defaultWorkouts } from "@/lib/data/default-plan";
import { exerciseLibrary } from "@/lib/data/exercises";

export default function DevPage() {
  return (
    <AppShell>
      <div className="space-y-4">
        <section>
          <p className="text-xs font-black uppercase text-primary">Dev</p>
          <h1 className="mt-1 text-3xl font-black">Raw Seed Inspection</h1>
        </section>
        <Card className="p-4">
          <pre className="max-h-[70vh] overflow-auto text-xs leading-5 text-muted-foreground">
            {JSON.stringify(
              {
                workouts: defaultWorkouts,
                exerciseCount: exerciseLibrary.length,
                firstExercises: exerciseLibrary.slice(0, 8),
              },
              null,
              2,
            )}
          </pre>
        </Card>
      </div>
    </AppShell>
  );
}
