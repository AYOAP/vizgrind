"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Minus, Plus, RotateCcw, Timer } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { exerciseById } from "@/lib/data/exercises";
import {
  chooseExerciseSubstitution,
  recommendNextWeight,
} from "@/lib/training/calculations";
import { generateDeterministicSessionReview } from "@/lib/training/session-review";
import type { EffortTag, ExercisePerformanceSnapshot, PerformedSet, PlannedWorkout, SkipReason } from "@/lib/training/types";
import { cn, formatPounds } from "@/lib/utils";

type Draft = {
  sessionId: string;
  startedAt: string;
  activeIndex: number;
  exerciseOverrides: Record<string, string>;
  cardioStatus: "pending" | "completed" | "skipped";
  cardioIntensity: "not_logged" | "too_easy" | "matched" | "too_hard";
  weight: number;
  reps: number;
  sets: PerformedSet[];
  skipped: Array<{ exerciseId: string; reason: SkipReason }>;
  restUntil?: number;
  review?: ReturnType<typeof generateDeterministicSessionReview>;
};

const effortLabels: Array<{ value: EffortTag; label: string }> = [
  { value: "easy", label: "Easy" },
  { value: "solid", label: "Solid" },
  { value: "maxed", label: "Maxed" },
  { value: "pain", label: "Pain" },
];

const skipReasons: Array<{ value: SkipReason; label: string }> = [
  { value: "busy_equipment", label: "Busy" },
  { value: "pain", label: "Pain" },
  { value: "time", label: "Time" },
  { value: "fatigue", label: "Fatigue" },
  { value: "did_not_want_to", label: "Nope" },
  { value: "other", label: "Other" },
];

export function WorkoutRunner({
  workout,
  sessionId,
  performanceSnapshots,
}: {
  workout: PlannedWorkout;
  sessionId: string;
  performanceSnapshots: Record<string, ExercisePerformanceSnapshot | undefined>;
}) {
  const [draftDateKey] = useState(() => formatLocalDateKey(new Date()));
  const storageKey = `vizgrind:draft:${sessionId}:${draftDateKey}`;
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [nowMs, setNowMs] = useState(0);
  const [selectedEffort, setSelectedEffort] = useState<EffortTag>("solid");
  const [showSwaps, setShowSwaps] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "synced" | "local" | "error">("idle");
  const [saveMessage, setSaveMessage] = useState("");
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => {
    const first = workout.exercises[0];
    const snapshot = performanceSnapshots[first.exerciseId];
    return {
      sessionId,
      startedAt: new Date().toISOString(),
      activeIndex: 0,
      exerciseOverrides: {},
      cardioStatus: "pending",
      cardioIntensity: "not_logged",
      weight: snapshot?.lastWeightLb ?? 50,
      reps: first.targetRepsMin,
      sets: [],
      skipped: [],
    };
  });

  const active = workout.exercises[draft.activeIndex] ?? workout.exercises[0];
  const activeExerciseId = draft.exerciseOverrides?.[active.id] ?? active.exerciseId;
  const exercise = exerciseById.get(activeExerciseId);
  const snapshot = performanceSnapshots[activeExerciseId];
  const setsForExercise = draft.sets.filter((set) => set.exerciseId === activeExerciseId);
  const activeBackupIds = activeExerciseId === active.exerciseId ? active.backupExerciseIds : undefined;
  const substitutions = useMemo(
    () => chooseExerciseSubstitution(activeExerciseId, 5, activeBackupIds),
    [activeBackupIds, activeExerciseId],
  );
  const recommendation = exercise
    ? recommendNextWeight({
        exercise,
        sets: setsForExercise,
        targetRepsMin: active.targetRepsMin,
        targetRepsMax: active.targetRepsMax,
        previousWeightLb: snapshot?.lastWeightLb,
      })
    : null;
  const restRemaining = draft.restUntil && nowMs ? Math.max(0, Math.ceil((draft.restUntil - nowMs) / 1000)) : 0;
  const finished = Boolean(draft.review);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const stored = window.localStorage.getItem(storageKey);
      if (stored) {
        try {
          const storedDraft = JSON.parse(stored) as Draft;
          setDraft({
            ...storedDraft,
            cardioStatus: storedDraft.cardioStatus ?? "pending",
            cardioIntensity: storedDraft.cardioIntensity ?? "not_logged",
          });
        } catch {
          window.localStorage.removeItem(storageKey);
        }
      }
      setDraftHydrated(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [storageKey]);

  useEffect(() => {
    if (draftHydrated) {
      window.localStorage.setItem(storageKey, JSON.stringify(draft));
    }
  }, [draft, draftHydrated, storageKey]);

  useEffect(() => {
    const updateClock = () => {
      const currentTime = Date.now();
      setNowMs(currentTime);
      setElapsedSeconds(Math.floor((currentTime - new Date(draft.startedAt).getTime()) / 1000));
    };
    updateClock();
    const interval = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(interval);
  }, [draft.startedAt]);

  function withExerciseIndex(current: Draft, requestedIndex: number) {
    const activeIndex = Math.max(0, Math.min(workout.exercises.length - 1, requestedIndex));
    const next = workout.exercises[activeIndex];
    const nextExerciseId = current.exerciseOverrides?.[next.id] ?? next.exerciseId;
    const nextSnapshot = performanceSnapshots[nextExerciseId];
    const hasLoggedSet = current.sets.some((set) => set.exerciseId === nextExerciseId);

    return {
      ...current,
      activeIndex,
      restUntil: undefined,
      weight: hasLoggedSet ? current.weight : nextSnapshot?.lastWeightLb ?? current.weight,
      reps: hasLoggedSet ? current.reps : next.targetRepsMin,
    };
  }

  function moveToExercise(index: number) {
    setDraft((current) => withExerciseIndex(current, index));
  }

  function completeSet() {
    const setNumber = setsForExercise.length + 1;
    const currentTime = Date.now();
    setNowMs(currentTime);
    const newSet: PerformedSet = {
      exerciseId: activeExerciseId,
      setNumber,
      targetRepsMin: active.targetRepsMin,
      targetRepsMax: active.targetRepsMax,
      actualWeightLb: draft.weight,
      actualReps: draft.reps,
      optionalEffort: selectedEffort,
      completed: true,
    };

    setDraft((current) => ({
      ...current,
      sets: [...current.sets, newSet],
      restUntil: currentTime + active.targetRestSeconds * 1000,
      reps: Math.min(active.targetRepsMax, current.reps + 1),
    }));
  }

  function skipExercise(reason: SkipReason) {
    setDraft((current) => ({
      ...withExerciseIndex(current, current.activeIndex + 1),
      skipped: [...current.skipped, { exerciseId: activeExerciseId, reason }],
    }));
  }

  async function finishWorkout() {
    const cardio = {
      ...workout.cardio,
      completed: draft.cardioStatus === "completed",
      status: draft.cardioStatus,
      intensity: draft.cardioIntensity,
    };
    const substitutionsUsed = Object.entries(draft.exerciseOverrides).map(([plannedExerciseId, substituteExerciseId]) => {
      const planned = workout.exercises.find((item) => item.id === plannedExerciseId);
      return {
        plannedExerciseId,
        originalExerciseId: planned?.exerciseId ?? "",
        substituteExerciseId,
      };
    });
    const review = generateDeterministicSessionReview({
      workout,
      sets: draft.sets,
      snapshots: performanceSnapshots,
      exerciseOverrides: draft.exerciseOverrides,
      cardio,
    });
    setDraft((current) => ({ ...current, review, restUntil: undefined }));
    setSaveState("saving");
    setSaveMessage("Saving session...");

    try {
      const response = await fetch("/api/workouts/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          workoutId: workout.id,
          workoutName: workout.name,
          startedAt: draft.startedAt,
          durationSeconds: elapsedSeconds,
          sets: draft.sets,
          skipped: draft.skipped,
          substitutions: substitutionsUsed,
          review,
          cardio,
        }),
      });
      const payload = (await response.json()) as { persisted?: boolean; mode?: string; message?: string };
      setSaveState(payload.persisted ? "synced" : "local");
      setSaveMessage(payload.persisted ? "Synced to Supabase" : payload.message ?? "Saved on this device");
    } catch {
      setSaveState("local");
      setSaveMessage("Saved on this device. Sync will be available after Supabase is connected.");
    }
  }

  if (finished && draft.review) {
    return (
      <div className="space-y-4 pb-24">
        <div className="flex items-center justify-between">
          <Link href="/dashboard" className="text-sm font-bold text-muted-foreground">
            Close
          </Link>
          <Badge className={saveState === "synced" ? "border-primary/30 text-primary" : ""}>
            {saveState === "saving" ? "Saving..." : saveState === "synced" ? "Synced" : "Saved locally"}
          </Badge>
        </div>
        <Card className="border-primary/30 bg-primary/[0.07] p-4">
          <p className="text-xs font-black uppercase text-primary">Session Review</p>
          <h1 className="mt-2 text-2xl font-black leading-tight">{draft.review.headline}</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">{draft.review.summary}</p>
        </Card>
        <InsightList title="What improved" items={draft.review.wins} />
        <InsightList title="Stalled / watch" items={draft.review.stalled.length ? draft.review.stalled : ["No hard stall flagged."]} />
        <InsightList
          title="Next move"
          items={draft.review.nextWorkoutAdjustments.map((item) => `${item.exercise}: ${item.change}`)}
        />
        <Card className="p-4">
          <p className="text-xs font-black uppercase text-muted-foreground">Coach note</p>
          <p className="mt-2 text-base font-black leading-6">{draft.review.coachNote}</p>
        </Card>
        {saveMessage ? (
          <Card className="p-4">
            <p className="text-xs font-black uppercase text-muted-foreground">Save status</p>
            <p className="mt-2 text-sm font-bold leading-5">{saveMessage}</p>
          </Card>
        ) : null}
        <Link href="/insights">
          <Button size="lg" className="w-full">Open Insights</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-28">
      <section className="rounded-lg border border-white/[0.08] bg-card/[0.88] p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase text-primary">{workout.name}</p>
            <h1 className="mt-1 text-2xl font-black leading-tight">{exercise?.name}</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Exercise {draft.activeIndex + 1}/{workout.exercises.length} · {formatTime(elapsedSeconds)}
            </p>
          </div>
          <div className="rounded-md bg-primary/[0.12] p-2 text-primary">
            <Timer className="h-5 w-5" />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <Mini label="Target" value={`${active.targetSets}x${active.targetRepsMin}-${active.targetRepsMax}`} />
          <Mini label="Rest" value={active.restLabel ?? `${Math.round(active.targetRestSeconds / 60)}m`} />
          <Mini label="Prev" value={snapshot ? `${snapshot.lastWeightLb}x${snapshot.lastReps}` : "-"} />
        </div>
      </section>

      {restRemaining > 0 ? (
        <Card className="border-primary/25 bg-primary/[0.06] p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase text-primary">Rest timer</p>
              <p className="text-3xl font-black">{formatTime(restRemaining)}</p>
            </div>
            <Button variant="secondary" onClick={() => setDraft((current) => ({ ...current, restUntil: undefined }))}>
              Skip
            </Button>
          </div>
        </Card>
      ) : null}

      <Card className="p-4">
        <div className="grid grid-cols-2 gap-3">
          <Stepper
            label="Weight"
            value={draft.weight}
            suffix="lb"
            step={exercise?.movementPattern.includes("lateral") ? 2.5 : 5}
            onChange={(value) => setDraft((current) => ({ ...current, weight: Math.max(0, value) }))}
          />
          <Stepper
            label="Reps"
            value={draft.reps}
            step={1}
            onChange={(value) => setDraft((current) => ({ ...current, reps: Math.max(0, value) }))}
          />
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2">
          {effortLabels.map((effort) => (
            <button
              key={effort.value}
              onClick={() => setSelectedEffort(effort.value)}
              className={cn(
                "tap-target rounded-md border border-white/[0.08] text-xs font-black",
                selectedEffort === effort.value ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground",
              )}
            >
              {effort.label}
            </button>
          ))}
        </div>

        <Button size="lg" className="mt-4 w-full text-lg" onClick={completeSet}>
          <Check className="h-5 w-5" />
          Complete Set {setsForExercise.length + 1}
        </Button>
      </Card>

      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-black uppercase text-muted-foreground">Completed sets</p>
            <p className="text-sm text-muted-foreground">Target {active.targetSets} sets before moving on.</p>
          </div>
          <Badge>{setsForExercise.length}/{active.targetSets}</Badge>
        </div>
        <div className="mt-3 space-y-2">
          {setsForExercise.length ? (
            setsForExercise.map((set) => (
              <div key={`${set.exerciseId}-${set.setNumber}`} className="flex items-center justify-between rounded-md bg-white/[0.04] px-3 py-2">
                <span className="text-sm font-bold">Set {set.setNumber}</span>
                <span className="text-sm font-black">{set.actualWeightLb} lb x {set.actualReps}</span>
              </div>
            ))
          ) : (
            <p className="rounded-md bg-white/[0.04] px-3 py-3 text-sm text-muted-foreground">
              {snapshot
                ? "First set is prefilled from your last performance. Tap + or - only if the gym says otherwise."
                : "No previous performance saved yet. Enter today's first working weight, then VizGrind will remember it."}
            </p>
          )}
        </div>
      </Card>

      <Card className="p-4">
        <button className="flex w-full items-center justify-between text-left" onClick={() => setShowSwaps((value) => !value)}>
          <span>
            <span className="block text-sm font-black">Busy Gym Swap</span>
            <span className="text-xs text-muted-foreground">Same target, less waiting.</span>
          </span>
          <RotateCcw className="h-5 w-5 text-primary" />
        </button>
        {showSwaps ? (
          <div className="mt-3 space-y-2">
            {substitutions.map((swap) => (
              <button
                key={swap.exercise.id}
                onClick={() => {
                  setDraft((current) => ({
                    ...current,
                    exerciseOverrides: { ...(current.exerciseOverrides ?? {}), [active.id]: swap.exercise.id },
                    weight: performanceSnapshots[swap.exercise.id]?.lastWeightLb ?? current.weight,
                    reps: active.targetRepsMin,
                  }));
                  setShowSwaps(false);
                }}
                className="w-full rounded-md border border-white/[0.08] bg-white/[0.03] p-3 text-left"
              >
                <span className="block text-sm font-black">{swap.rank}. {swap.exercise.name}</span>
                <span className="mt-1 block text-xs leading-4 text-muted-foreground">{swap.reason}</span>
              </button>
            ))}
          </div>
        ) : null}
      </Card>

      <Card className="p-4">
        <p className="text-xs font-black uppercase text-muted-foreground">Skip if needed</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {skipReasons.map((reason) => (
            <Button key={reason.value} variant="secondary" size="sm" onClick={() => skipExercise(reason.value)}>
              {reason.label}
            </Button>
          ))}
        </div>
      </Card>

      {recommendation ? (
        <Card className="p-4">
          <p className="text-xs font-black uppercase text-primary">Next time</p>
          <p className="mt-1 text-base font-black">{formatPounds(recommendation.nextWeightLb)} · {recommendation.action.replace("_", " ")}</p>
          <p className="mt-2 text-sm leading-5 text-muted-foreground">{recommendation.reason}</p>
        </Card>
      ) : null}

      <Card className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase text-primary">Post-lift cardio</p>
            <p className="mt-1 text-sm font-bold leading-5">
              {workout.cardio.minutes} min · RPE {workout.cardio.targetRpe} · {workout.cardio.preferred ?? workout.cardio.mode}
            </p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{workout.cardio.notes}</p>
          </div>
          <Badge>{draft.cardioStatus === "completed" ? "Done" : draft.cardioStatus === "skipped" ? "Skipped" : "Later"}</Badge>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {([
            ["completed", "Done"],
            ["skipped", "Skipped"],
            ["pending", "Later"],
          ] as const).map(([status, label]) => (
            <Button
              key={status}
              variant={draft.cardioStatus === status ? "default" : "secondary"}
              size="sm"
              onClick={() =>
                setDraft((current) => ({
                  ...current,
                  cardioStatus: status,
                  cardioIntensity: status === "completed" ? current.cardioIntensity : "not_logged",
                }))
              }
            >
              {label}
            </Button>
          ))}
        </div>
        {draft.cardioStatus === "completed" ? (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {([
              ["too_easy", "Easy"],
              ["matched", "Hit RPE"],
              ["too_hard", "Too hard"],
            ] as const).map(([intensity, label]) => (
              <button
                key={intensity}
                onClick={() => setDraft((current) => ({ ...current, cardioIntensity: intensity }))}
                className={cn(
                  "tap-target rounded-md border border-white/[0.08] text-xs font-black",
                  draft.cardioIntensity === intensity ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
      </Card>

      <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-[#07090d]/95 p-3 backdrop-blur-xl">
        <div className="mx-auto grid max-w-md grid-cols-[3.5rem_1fr_3.5rem] gap-2">
          <Button
            variant="secondary"
            size="icon"
            onClick={() => moveToExercise(draft.activeIndex - 1)}
            disabled={draft.activeIndex === 0}
            aria-label="Previous exercise"
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
          {setsForExercise.length < active.targetSets ? (
            <Button size="lg" onClick={completeSet}>
              Complete Set {setsForExercise.length + 1}
            </Button>
          ) : draft.activeIndex === workout.exercises.length - 1 ? (
            <Button size="lg" onClick={finishWorkout}>Finish Workout</Button>
          ) : (
            <Button
              size="lg"
              onClick={() => moveToExercise(draft.activeIndex + 1)}
            >
              Next Exercise
            </Button>
          )}
          <Button
            variant="secondary"
            size="icon"
            onClick={() => moveToExercise(draft.activeIndex + 1)}
            disabled={draft.activeIndex === workout.exercises.length - 1}
            aria-label="Next exercise"
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function Stepper({
  label,
  value,
  suffix,
  step,
  onChange,
}: {
  label: string;
  value: number;
  suffix?: string;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="rounded-lg border border-white/[0.08] bg-white/[0.035] p-3">
      <p className="text-center text-xs font-black uppercase text-muted-foreground">{label}</p>
      <div className="mt-3 flex items-center justify-between gap-2">
        <button className="grid h-12 w-12 place-items-center rounded-md bg-secondary" onClick={() => onChange(value - step)}>
          <Minus className="h-5 w-5" />
        </button>
        <div className="min-w-0 text-center">
          <p className="text-3xl font-black leading-none">{Number.isInteger(value) ? value : value.toFixed(1)}</p>
          {suffix ? <p className="mt-1 text-xs font-bold text-muted-foreground">{suffix}</p> : null}
        </div>
        <button className="grid h-12 w-12 place-items-center rounded-md bg-primary text-primary-foreground" onClick={() => onChange(value + step)}>
          <Plus className="h-5 w-5" />
        </button>
      </div>
    </div>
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

function InsightList({ title, items }: { title: string; items: string[] }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-black uppercase text-muted-foreground">{title}</p>
      <div className="mt-3 space-y-2">
        {items.map((item) => (
          <div key={item} className="flex gap-2 rounded-md bg-white/[0.04] p-3 text-sm leading-5">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>{item}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${minutes}:${remaining.toString().padStart(2, "0")}`;
}

function formatLocalDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
