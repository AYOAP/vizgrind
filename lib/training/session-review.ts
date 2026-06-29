import { exerciseById } from "@/lib/data/exercises";
import { calculateVolumeLoad, detectPRs } from "@/lib/training/calculations";
import type { ExercisePerformanceSnapshot, PerformedSet, PlannedWorkout } from "@/lib/training/types";

export type SessionReview = {
  headline: string;
  summary: string;
  wins: string[];
  stalled: string[];
  prs: Array<{ type: string; exercise: string; detail: string }>;
  nextWorkoutAdjustments: Array<{ exercise: string; change: string; reason: string }>;
  coachNote: string;
  riskWarnings: string[];
};

export function generateDeterministicSessionReview(args: {
  workout: PlannedWorkout;
  sets: PerformedSet[];
  snapshots?: Record<string, ExercisePerformanceSnapshot | undefined>;
  exerciseOverrides?: Record<string, string>;
  cardio?: PlannedWorkout["cardio"] & {
    completed?: boolean;
    status?: "pending" | "completed" | "skipped";
    intensity?: "not_logged" | "too_easy" | "matched" | "too_hard";
  };
}): SessionReview {
  const volume = calculateVolumeLoad(args.sets);
  const prs = detectPRs(args.sets, args.snapshots ?? {});
  const completedExercises = new Set(args.sets.map((set) => set.exerciseId));
  const substitutions = Object.entries(args.exerciseOverrides ?? {})
    .map(([plannedId, substituteId]) => {
      const planned = args.workout.exercises.find((exercise) => exercise.id === plannedId);
      if (!planned || !completedExercises.has(substituteId)) return null;
      return {
        original: exerciseById.get(planned.exerciseId)?.name ?? planned.exerciseId,
        substitute: exerciseById.get(substituteId)?.name ?? substituteId,
      };
    })
    .filter(Boolean) as Array<{ original: string; substitute: string }>;
  const coveredBySubstitute = new Set(
    Object.entries(args.exerciseOverrides ?? {})
      .filter(([, substituteId]) => completedExercises.has(substituteId))
      .map(([plannedId]) => plannedId),
  );
  const missed = args.workout.exercises.filter(
    (exercise) => !completedExercises.has(exercise.exerciseId) && !coveredBySubstitute.has(exercise.id),
  );
  const grinderCount = args.sets.filter((set) => set.optionalEffort === "maxed").length;
  const painCount = args.sets.filter((set) => set.optionalEffort === "pain").length;

  const wins = [
    `${args.sets.length} working sets logged with ${Math.round(volume).toLocaleString()} lb total volume.`,
    prs.length ? `${prs.length} PR signal${prs.length === 1 ? "" : "s"} hit.` : "No PR hype needed; logging stayed consistent.",
    buildCardioNote(args.cardio),
    substitutions.length
      ? `Substituted ${substitutions.map((item) => `${item.original} -> ${item.substitute}`).join(", ")}.`
      : "No equipment substitutions logged.",
  ];

  const stalled = missed.map((item) => exerciseById.get(item.exerciseId)?.name ?? item.exerciseId);

  return {
    headline: prs.length ? "Progression moved. Keep the pressure on." : "Work logged. Next session decides the jump.",
    summary:
      stalled.length > 0
        ? `${args.workout.name} is mostly logged, but ${stalled.join(", ")} still needs attention.`
        : `${args.workout.name} is in the books. The plan has enough data to call the next move.`,
    wins,
    stalled,
    prs,
    nextWorkoutAdjustments: args.workout.exercises.slice(0, 2).map((exercise) => ({
      exercise: exerciseById.get(exercise.exerciseId)?.name ?? exercise.exerciseId,
      change: "Hold load unless all sets hit the top of range.",
      reason: "Double progression beats random workout noise.",
    })),
    coachNote:
      grinderCount > 2
        ? "You pushed hard. Good. Now do not confuse grinders with progress; next exposure needs cleaner reps or a smarter hold."
        : "You did not need motivation today. You needed execution. Beat reps first, then earn the jump.",
    riskWarnings: painCount ? ["Pain tag logged. Stop chasing load until movement quality is clean."] : [],
  };
}

function buildCardioNote(
  cardio:
    | (PlannedWorkout["cardio"] & {
        completed?: boolean;
        status?: "pending" | "completed" | "skipped";
        intensity?: "not_logged" | "too_easy" | "matched" | "too_hard";
      })
    | undefined,
) {
  if (!cardio) return "Cardio was not logged, so no match claim is made.";
  if (cardio.status === "skipped") return `Cardio skipped. Target was ${cardio.minutes} min at RPE ${cardio.targetRpe}.`;
  if (cardio.completed && cardio.intensity === "matched") {
    return `Cardio matched the target: ${cardio.minutes} min at RPE ${cardio.targetRpe}.`;
  }
  if (cardio.completed && cardio.intensity === "too_easy") {
    return `Cardio completed but felt under target. Aim for RPE ${cardio.targetRpe} next time.`;
  }
  if (cardio.completed && cardio.intensity === "too_hard") {
    return `Cardio completed but overshot the target. Keep it at RPE ${cardio.targetRpe} next time.`;
  }
  if (cardio.completed) return `Cardio completed, but intensity match was not tagged. Target was RPE ${cardio.targetRpe}.`;
  return `Cardio target was ${cardio.minutes} min at RPE ${cardio.targetRpe}; completion was not logged.`;
}
