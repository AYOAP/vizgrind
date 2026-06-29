import { exerciseById, exerciseLibrary } from "@/lib/data/exercises";
import type {
  Exercise,
  ExercisePerformanceSnapshot,
  MuscleGroup,
  PerformedSet,
  PlannedWorkout,
  PR,
  SkipReason,
} from "@/lib/training/types";

export type ProgressionRecommendation = {
  nextWeightLb: number;
  action: "increase_load" | "hold_load" | "reduce_load";
  reason: string;
};

type Exposure = {
  weightLb: number;
  reps: number[];
  volumeLoad: number;
  maxEstimated1RM: number | null;
  effortTags?: string[];
};

export function calculateVolumeLoad(sets: Pick<PerformedSet, "actualWeightLb" | "actualReps" | "completed">[]) {
  return sets.reduce((total, set) => {
    if (set.completed === false) return total;
    return total + set.actualWeightLb * set.actualReps;
  }, 0);
}

export function calculateEstimated1RM(weight: number, reps: number) {
  if (weight <= 0 || reps < 1 || reps > 12) return null;
  return Number((weight * (1 + reps / 30)).toFixed(1));
}

export function calculateWeeklyMuscleSets(sets: PerformedSet[], exercises = exerciseById) {
  const totals: Partial<Record<MuscleGroup, number>> = {};

  for (const set of sets) {
    if (set.completed === false) continue;
    const exercise = exercises.get(set.exerciseId);
    if (!exercise) continue;
    for (const muscle of exercise.primaryMuscles) {
      totals[muscle] = (totals[muscle] ?? 0) + 1;
    }
  }

  return totals;
}

export function calculateAdherence(plannedSessions: number, completedSessions: number) {
  if (plannedSessions <= 0) return { completedSessions, plannedSessions, rate: 0 };
  return {
    completedSessions,
    plannedSessions,
    rate: Number((completedSessions / plannedSessions).toFixed(2)),
  };
}

export function recommendNextWeight(args: {
  exercise: Exercise;
  sets: PerformedSet[];
  targetRepsMin: number;
  targetRepsMax: number;
  previousWeightLb?: number;
  recentExposures?: Exposure[];
}): ProgressionRecommendation {
  const workingSets = args.sets.filter((set) => set.completed !== false);
  const currentWeight = workingSets[0]?.actualWeightLb ?? args.previousWeightLb ?? 0;
  const allTopRange =
    workingSets.length > 0 && workingSets.every((set) => set.actualReps >= args.targetRepsMax);

  const repeatedGrinders = args.recentExposures
    ?.slice(-2)
    .every((exposure) => exposure.effortTags?.includes("maxed"));
  const fallingReps = args.recentExposures
    ? args.recentExposures.slice(-2).every((exposure, index, exposures) => {
        if (index === 0) return true;
        return sum(exposure.reps) < sum(exposures[index - 1].reps);
      })
    : false;

  if (repeatedGrinders && fallingReps) {
    return {
      nextWeightLb: currentWeight,
      action: "hold_load",
      reason:
        "Performance dropped across 2 hard exposures. Hold load, clean up reps, and review if it repeats.",
    };
  }

  if (!allTopRange) {
    return {
      nextWeightLb: currentWeight,
      action: "hold_load",
      reason: "Keep the load and beat reps before changing anything.",
    };
  }

  const jump = getDefaultJump(args.exercise);
  return {
    nextWeightLb: currentWeight + jump,
    action: "increase_load",
    reason: `All working sets hit ${args.targetRepsMax}. Add ${jump} lb next exposure.`,
  };
}

export function detectStaleExercise(exposures: Exposure[]) {
  if (exposures.length < 3) {
    return { stale: false, count: 0, reason: "Not enough exposures to call it stale." };
  }

  const recent = exposures.slice(-3);
  const bestFirst = bestExposureScore(recent[0]);
  const progressed = recent.slice(1).some((exposure) => bestExposureScore(exposure) > bestFirst);

  if (progressed) return { stale: false, count: 0, reason: "Recent exposure still moved." };

  const count = exposures
    .slice()
    .reverse()
    .findIndex((exposure) => bestExposureScore(exposure) > bestFirst);

  return {
    stale: true,
    count: count === -1 ? exposures.length : count,
    reason:
      exposures.length >= 4
        ? "No meaningful progress across 4+ exposures. Consider holding load to beat reps, changing rep range, using the top backup, or reducing volume only if fatigue supports it."
        : "No meaningful progress across 3 exposures. Watch it next time before changing the plan.",
  };
}

export function detectPRs(
  sets: PerformedSet[],
  snapshots: Record<string, ExercisePerformanceSnapshot | undefined>,
  exercises = exerciseById,
): PR[] {
  const prs: PR[] = [];
  const byExercise = groupBy(sets.filter((set) => set.completed !== false), (set) => set.exerciseId);

  for (const [exerciseId, exerciseSets] of Object.entries(byExercise)) {
    const exercise = exercises.get(exerciseId);
    const name = exercise?.name ?? exerciseId;
    const snapshot = snapshots[exerciseId];
    const bestSet = exerciseSets.reduce((best, set) => {
      if (!best) return set;
      if (set.actualWeightLb > best.actualWeightLb) return set;
      if (set.actualWeightLb === best.actualWeightLb && set.actualReps > best.actualReps) return set;
      return best;
    }, undefined as PerformedSet | undefined);

    if (!bestSet) continue;

    const bestE1RM = Math.max(
      ...exerciseSets.map((set) => calculateEstimated1RM(set.actualWeightLb, set.actualReps) ?? 0),
    );

    if (!snapshot || bestSet.actualWeightLb > snapshot.bestWeightLb) {
      prs.push({ type: "weight", exercise: name, detail: `${bestSet.actualWeightLb} lb for ${bestSet.actualReps}` });
    } else if (
      bestSet.actualWeightLb === snapshot.bestWeightLb &&
      bestSet.actualReps > snapshot.bestReps
    ) {
      prs.push({
        type: "reps_at_weight",
        exercise: name,
        detail: `${bestSet.actualReps} reps at ${bestSet.actualWeightLb} lb`,
      });
    }

    if (bestE1RM && (!snapshot || bestE1RM > snapshot.bestEstimated1RM)) {
      prs.push({ type: "estimated_1rm", exercise: name, detail: `Estimated 1RM ${bestE1RM.toFixed(1)} lb` });
    }
  }

  return prs;
}

export function buildWorkoutHistorySummaryForAI(args: {
  sessions: Array<{
    date: string;
    name: string;
    completed: boolean;
    volumeLoad: number;
    prs?: PR[];
    staleExercises?: string[];
    skipped?: Array<{ exercise: string; reason: SkipReason }>;
    coachNote?: string;
  }>;
  maxSessions?: number;
}) {
  const maxSessions = args.maxSessions ?? 10;
  return args.sessions.slice(-maxSessions).map((session) => ({
    date: session.date,
    name: session.name,
    completed: session.completed,
    volumeLoad: session.volumeLoad,
    prs: session.prs?.slice(0, 5) ?? [],
    staleExercises: session.staleExercises?.slice(0, 5) ?? [],
    skipped: session.skipped?.slice(0, 5) ?? [],
    coachNote: session.coachNote,
  }));
}

export function chooseExerciseSubstitution(exerciseId: string, limit = 6, preferredIds: string[] = []) {
  const original = exerciseById.get(exerciseId);
  if (!original) return [];

  const preferredOverrides: Record<string, string[]> = {
    "smith-machine-flat-press": ["machine-chest-press", "dumbbell-bench-press", "cable-press", "weighted-push-up"],
    "incline-smith-press": ["incline-dumbbell-press", "incline-machine-chest-press", "barbell-incline-press"],
    "machine-chest-press": ["smith-machine-flat-press", "flat-dumbbell-press", "cable-press", "pec-deck-fly"],
    "flat-dumbbell-press": ["smith-machine-flat-press", "machine-chest-press", "barbell-bench-press"],
    "hack-squat": [
      "smith-machine-squat",
      "leg-press",
      "pendulum-squat",
      "dumbbell-goblet-squat",
      "bulgarian-split-squat",
      "leg-extension",
    ],
    "leg-press": ["hack-squat", "smith-machine-squat", "pendulum-squat", "dumbbell-goblet-squat"],
    "dumbbell-romanian-deadlift": [
      "smith-machine-romanian-deadlift",
      "romanian-deadlift",
      "45-degree-back-extension",
      "lying-leg-curl",
    ],
    "pull-up": [
      "neutral-grip-lat-pulldown",
      "assisted-pull-up",
      "single-arm-lat-pulldown",
      "machine-high-row",
    ],
    "neutral-grip-lat-pulldown": ["assisted-pull-up", "single-arm-lat-pulldown", "machine-high-row"],
    "seated-cable-row": ["chest-supported-row", "machine-row-neutral-grip", "single-arm-cable-row"],
    "single-arm-cable-row": ["machine-row-neutral-grip", "seated-cable-row", "chest-supported-row"],
    "machine-lateral-raise": ["cable-lateral-raise", "dumbbell-lateral-raise", "lean-away-cable-lateral-raise"],
    "cable-lateral-raise": ["machine-lateral-raise", "dumbbell-lateral-raise"],
    "leg-extension": ["bulgarian-split-squat", "spanish-squat", "feet-low-leg-press"],
    "seated-leg-curl": ["lying-leg-curl", "cable-hamstring-curl"],
    "lying-leg-curl": ["seated-leg-curl", "cable-hamstring-curl", "dumbbell-leg-curl"],
    "45-degree-back-extension": ["dumbbell-romanian-deadlift", "smith-machine-romanian-deadlift", "reverse-hyper"],
  };

  const prioritizedIds = preferredIds.length ? preferredIds : preferredOverrides[exerciseId] ?? [];
  const priorityRank = new Map(prioritizedIds.map((id, index) => [id, index + 1]));
  const override = prioritizedIds
    ?.map((id) => exerciseById.get(id))
    .filter(Boolean) as Exercise[] | undefined;

  const candidates = exerciseLibrary
    .filter((candidate) => candidate.id !== original.id)
    .map((candidate) => ({
      exercise: candidate,
      score: scoreSubstitution(original, candidate) + (priorityRank.has(candidate.id) ? 1000 - (priorityRank.get(candidate.id) ?? 0) : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .map((candidate) => candidate.exercise);

  const merged = [...(override ?? []), ...candidates].filter(
    (exercise, index, all) => all.findIndex((other) => other.id === exercise.id) === index,
  );

  return merged.slice(0, limit).map((exercise, index) => ({
    rank: index + 1,
    exercise,
    reason: priorityRank.has(exercise.id)
      ? `Plan-ranked backup #${priorityRank.get(exercise.id)}. ${buildSubstitutionReason(original, exercise)}`
      : buildSubstitutionReason(original, exercise),
  }));
}

export function adaptNextWorkoutAfterMiss(args: {
  missedWorkout: PlannedWorkout;
  nextWorkout: PlannedWorkout;
  consecutiveMisses?: number;
  sickOrTravel?: boolean;
}) {
  if (args.sickOrTravel || (args.consecutiveMisses ?? 0) >= 2) {
    return {
      mode: "ramp_up",
      note: "Return with lower volume. Do not double missed work; rebuild momentum with clean reps.",
      addedExercises: [] as string[],
    };
  }

  if (args.missedWorkout.id === "lower-hypertrophy" && args.nextWorkout.id === "upper-density") {
    return {
      mode: "recover_missed_lower",
      note: "Lower was missed once. If time allows, add one hamstring curl slot before cardio; do not double the entire day.",
      addedExercises: ["seated-leg-curl"],
    };
  }

  return {
    mode: "continue",
    note: "One missed workout does not need punishment volume. Continue the split and watch weekly targets.",
    addedExercises: [] as string[],
  };
}

function scoreSubstitution(original: Exercise, candidate: Exercise) {
  const muscleOverlap = candidate.primaryMuscles.filter((muscle) => original.primaryMuscles.includes(muscle)).length;
  const secondaryOverlap = candidate.secondaryMuscles.filter((muscle) => original.primaryMuscles.includes(muscle)).length;
  const samePattern = candidate.movementPattern === original.movementPattern ? 4 : 0;
  const similarPattern = isSimilarPattern(original.movementPattern, candidate.movementPattern) ? 2 : 0;

  return (
    muscleOverlap * 8 +
    secondaryOverlap * 3 +
    samePattern +
    similarPattern +
    candidate.userPreferenceScore +
    candidate.crowdedGymScore -
    candidate.awkwardnessScore -
    candidate.setupTimeScore
  );
}

function buildSubstitutionReason(original: Exercise, candidate: Exercise) {
  if (candidate.movementPattern === original.movementPattern) {
    return `Same movement pattern for ${original.primaryMuscles.join("/")}, faster to execute if equipment is open.`;
  }
  if (candidate.primaryMuscles.some((muscle) => original.primaryMuscles.includes(muscle))) {
    return `Keeps the target muscle on plan with a similar fatigue cost.`;
  }
  return "Fallback option for crowded-gym triage.";
}

function getDefaultJump(exercise: Exercise) {
  const lower = exercise.primaryMuscles.some((muscle) =>
    ["quads", "hamstrings", "glutes", "calves"].includes(muscle),
  );
  const isolation = [
    "lateral_raise",
    "rear_delt",
    "curl",
    "triceps_extension",
    "knee_extension",
    "knee_flexion",
    "calf_raise",
    "spinal_flexion",
    "hip_flexion",
  ].includes(exercise.movementPattern);

  if (lower && !isolation) return 10;
  if (lower) return 5;
  if (isolation) return 2.5;
  return 5;
}

function bestExposureScore(exposure: Exposure) {
  return Math.max(exposure.volumeLoad, exposure.maxEstimated1RM ?? 0, exposure.weightLb * sum(exposure.reps));
}

function isSimilarPattern(a: string, b: string) {
  const families = [
    ["horizontal_press", "incline_press", "fly"],
    ["vertical_pull", "horizontal_pull", "straight_arm_pull"],
    ["squat", "leg_press", "lunge", "knee_extension"],
    ["hinge", "knee_flexion"],
    ["spinal_flexion", "hip_flexion", "anti_extension"],
  ];
  return families.some((family) => family.includes(a) && family.includes(b));
}

function roundToNearest(value: number, nearest: number) {
  return Math.round(value / nearest) * nearest;
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

function groupBy<T>(items: T[], getKey: (item: T) => string) {
  return items.reduce<Record<string, T[]>>((groups, item) => {
    const key = getKey(item);
    groups[key] ??= [];
    groups[key].push(item);
    return groups;
  }, {});
}
