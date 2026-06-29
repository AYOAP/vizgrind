import Link from "next/link";
import { AlertTriangle, Flame, Footprints, Play, Trophy } from "lucide-react";
import { AppShell, Motto } from "@/components/app-shell";
import { MetricCard } from "@/components/metric-card";
import { VolumeBars } from "@/components/volume-bars";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getNextWorkout, getTodayWorkout } from "@/lib/data/default-plan";
import { getDashboardData } from "@/lib/data/live";

export default async function DashboardPage() {
  const dashboard = await getDashboardData();
  const today = new Date();
  const workout = getTodayWorkout(today);
  const nextWorkout = getNextWorkout(today);

  return (
    <AppShell current="/dashboard">
      <div className="space-y-4">
        <section className="rounded-lg border border-primary/20 bg-[linear-gradient(145deg,rgba(255,90,31,0.16),rgba(17,24,33,0.86)_42%,rgba(8,10,14,0.96))] p-4 shadow-[0_0_42px_rgba(255,90,31,0.12)]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase text-primary">{workout ? "Today" : "Weekend Reset"}</p>
              <h1 className="mt-1 text-3xl font-black leading-none">{workout?.name ?? "No Gym Today"}</h1>
              <p className="mt-2 text-sm font-semibold text-muted-foreground">
                {workout?.focus ?? "Keep the weekend free. Optional walk, pickleball, golf, mobility, or nothing."}
              </p>
            </div>
            <Badge className="border-primary/30 text-primary">{workout ? "60 min" : "Off"}</Badge>
          </div>
          {workout ? (
            <Link href={`/workout/${workout.id}`} className="mt-5 block">
              <Button size="lg" className="w-full text-lg">
                <Play className="h-5 w-5 fill-current" />
                Start Today&apos;s Lift
              </Button>
            </Link>
          ) : (
            <div className="mt-5 grid grid-cols-[1fr_auto] gap-2">
              <Link href={`/workout/${nextWorkout.id}`}>
                <Button size="lg" className="w-full">
                  <Play className="h-5 w-5 fill-current" />
                  Start {nextWorkout.name}
                </Button>
              </Link>
              <Link href="/today">
                <Button variant="secondary" size="icon" aria-label="Open recovery day">
                  <Footprints className="h-5 w-5" />
                </Button>
              </Link>
            </div>
          )}
          <div className="mt-4">
            <Motto />
          </div>
        </section>

        <div className="grid grid-cols-2 gap-3">
          <MetricCard
            label="Week"
            value={`${dashboard.weekCompleted}/${dashboard.weekPlanned}`}
            hint="Weekday lifts"
            tone="orange"
          />
          <MetricCard label="Cardio" value={`${dashboard.cardioCompletedMinutes}/${dashboard.cardioTargetMinutes}`} hint="Minutes done" />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Weekly Muscle Volume</CardTitle>
          </CardHeader>
          <CardContent>
            <VolumeBars sets={dashboard.muscleSets} />
          </CardContent>
        </Card>

        <div className="grid gap-3">
          <Signal icon={Flame} title="Last workout" body={dashboard.lastSummary} />
          <Signal icon={AlertTriangle} title="Watch lift" body={dashboard.watchLift} tone="warn" />
          <Signal icon={Trophy} title="Top signal" body={dashboard.topSignal} tone="orange" />
        </div>

        <Card className="border-primary/25 bg-primary/[0.06]">
          <CardHeader>
            <CardTitle>Coach Note</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm font-bold leading-6">{dashboard.coachNote}</p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

function Signal({
  icon: Icon,
  title,
  body,
  tone = "default",
}: {
  icon: typeof Flame;
  title: string;
  body: string;
  tone?: "default" | "orange" | "warn";
}) {
  return (
    <Card className={tone === "orange" ? "border-primary/25" : tone === "warn" ? "border-[#ffb13d]/25" : ""}>
      <CardContent className="flex items-start gap-3 pt-4">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-white/[0.04] text-primary">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs font-black uppercase text-muted-foreground">{title}</p>
          <p className="mt-1 text-sm font-bold leading-5">{body}</p>
        </div>
      </CardContent>
    </Card>
  );
}
