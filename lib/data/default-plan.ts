import type { PlannedExercise, PlannedWorkout } from "@/lib/training/types";

type PlannedExerciseOptions = {
  restLabel: string;
  backups: string[];
  notes?: string;
};

const pe = (
  exerciseId: string,
  targetSets: number,
  targetRepsMin: number,
  targetRepsMax: number,
  targetRestSeconds: number,
  options: PlannedExerciseOptions,
): PlannedExercise => ({
  id: `${exerciseId}-${targetSets}x${targetRepsMin}-${targetRepsMax}`,
  exerciseId,
  targetSets,
  targetRepsMin,
  targetRepsMax,
  targetRestSeconds,
  restLabel: options.restLabel,
  backupExerciseIds: options.backups,
  notes: options.notes,
});

export const weeklyTargets = {
  chest: { min: 11, max: 13 },
  back: { min: 11, max: 13 },
  side_delts: { min: 4, max: 6 },
  rear_delts: { min: 3, max: 5 },
  triceps: { min: 4, max: 6 },
  biceps: { min: 4, max: 6 },
  quads: { min: 8, max: 10 },
  hamstrings: { min: 8, max: 10 },
  glutes: { min: 2, max: 6 },
  calves: { min: 4, max: 6 },
  abs: { min: 4, max: 6 },
  cardio: { min: 75, max: 75 },
} as const;

export const defaultWorkouts: PlannedWorkout[] = [
  {
    id: "upper-strength",
    dayOfWeek: 1,
    name: "Upper Strength",
    focus: "Chest/back priority with hard post-lift conditioning",
    estimatedMinutes: 60,
    exercises: [
      pe("incline-smith-press", 3, 5, 8, 150, {
        restLabel: "2-3m",
        backups: ["incline-dumbbell-press", "incline-machine-chest-press", "barbell-incline-press"],
        notes: "Anchor lift for this 6-week block. Hold load until all 3 sets hit 8 clean reps.",
      }),
      pe("pull-up", 3, 5, 8, 150, {
        restLabel: "2-3m",
        backups: ["neutral-grip-lat-pulldown", "assisted-pull-up", "single-arm-lat-pulldown"],
        notes: "Weighted if strong today, assisted if needed. Same rep target either way.",
      }),
      pe("machine-chest-press", 2, 8, 12, 105, {
        restLabel: "90-120s",
        backups: ["smith-machine-flat-press", "flat-dumbbell-press", "cable-press"],
      }),
      pe("chest-supported-row", 2, 8, 12, 105, {
        restLabel: "90-120s",
        backups: ["seated-cable-row", "machine-row-neutral-grip", "dumbbell-row-bench-supported"],
      }),
      pe("machine-lateral-raise", 2, 12, 20, 75, {
        restLabel: "60-90s",
        backups: ["cable-lateral-raise", "dumbbell-lateral-raise", "lean-away-cable-lateral-raise"],
        notes: "Final set can get very close to failure if form stays clean.",
      }),
      pe("cable-rope-crunch", 2, 10, 15, 60, {
        restLabel: "45-60s",
        backups: ["weighted-decline-crunch", "machine-crunch", "hanging-knee-raise"],
      }),
    ],
    cardio: {
      mode: "treadmill",
      minutes: 15,
      targetRpe: "7-8",
      preferred: "Treadmill or StairMaster",
      notes: "Hard but sustainable finish after lifting. Short phrases only by the end.",
    },
  },
  {
    id: "lower-strength",
    dayOfWeek: 2,
    name: "Lower Strength",
    focus: "Quad strength, hinge strength, and easy base cardio",
    estimatedMinutes: 60,
    exercises: [
      pe("leg-press", 3, 6, 10, 150, {
        restLabel: "2-3m",
        backups: ["hack-squat", "smith-machine-squat", "pendulum-squat", "dumbbell-goblet-squat"],
        notes: "High-value leg anchor without squat-rack dependence.",
      }),
      pe("dumbbell-romanian-deadlift", 3, 8, 10, 120, {
        restLabel: "2m",
        backups: ["smith-machine-romanian-deadlift", "romanian-deadlift", "45-degree-back-extension", "lying-leg-curl"],
        notes: "Hinge for stretch and control, not conventional deadlift setup drama.",
      }),
      pe("leg-extension", 2, 10, 15, 75, {
        restLabel: "60-90s",
        backups: ["bulgarian-split-squat", "spanish-squat", "feet-low-leg-press"],
      }),
      pe("seated-leg-curl", 2, 10, 15, 75, {
        restLabel: "60-90s",
        backups: ["lying-leg-curl", "cable-hamstring-curl"],
      }),
      pe("standing-calf-raise", 2, 8, 12, 75, {
        restLabel: "60-90s",
        backups: ["leg-press-calf-raise", "seated-calf-raise", "smith-machine-calf-raise"],
      }),
    ],
    cardio: {
      mode: "treadmill",
      minutes: 15,
      targetRpe: "4-5",
      preferred: "Incline treadmill walk",
      backup: "Easy treadmill jog or bike",
      notes: "Easy base work. Keep legs fresh enough to progress.",
    },
  },
  {
    id: "upper-hypertrophy",
    dayOfWeek: 3,
    name: "Upper Hypertrophy",
    focus: "Aesthetic upper build with chest, delts, arms, and back",
    estimatedMinutes: 60,
    exercises: [
      pe("flat-dumbbell-press", 3, 8, 12, 120, {
        restLabel: "2m",
        backups: ["smith-machine-flat-press", "machine-chest-press", "barbell-bench-press"],
        notes: "Beat reps before adding load. Deep stretch, stable shoulder path.",
      }),
      pe("seated-cable-row", 2, 8, 12, 105, {
        restLabel: "90-120s",
        backups: ["chest-supported-row", "machine-row-neutral-grip", "single-arm-cable-row"],
      }),
      pe("seated-machine-shoulder-press", 2, 6, 10, 105, {
        restLabel: "90-120s",
        backups: ["dumbbell-shoulder-press", "smith-machine-shoulder-press", "landmine-press"],
      }),
      pe("high-to-low-cable-fly", 2, 12, 15, 75, {
        restLabel: "60-90s",
        backups: ["pec-deck-fly", "machine-fly", "dumbbell-fly"],
      }),
      pe("cable-lateral-raise", 2, 12, 20, 75, {
        restLabel: "60-90s",
        backups: ["machine-lateral-raise", "dumbbell-lateral-raise"],
        notes: "Target-muscle feel matters here. No momentum chase.",
      }),
      pe("overhead-rope-triceps-extension", 2, 10, 15, 75, {
        restLabel: "60-90s",
        backups: ["cable-skullcrusher", "dumbbell-overhead-triceps-extension", "machine-dip"],
      }),
      pe("preacher-curl-machine", 2, 10, 15, 75, {
        restLabel: "60-90s",
        backups: ["incline-dumbbell-curl", "cable-curl", "machine-curl", "ez-bar-curl"],
      }),
    ],
    cardio: {
      mode: "treadmill",
      minutes: 15,
      targetRpe: "7",
      preferred: "Treadmill or StairMaster",
      notes: "Hard, controlled finish. Do not turn it into a max-effort sprint.",
    },
  },
  {
    id: "lower-hypertrophy",
    dayOfWeek: 4,
    name: "Lower Hypertrophy",
    focus: "Posterior chain, quads, calves, and low-interference cardio",
    estimatedMinutes: 60,
    exercises: [
      pe("hack-squat", 3, 8, 10, 150, {
        restLabel: "2-3m",
        backups: ["smith-machine-squat", "leg-press", "pendulum-squat", "dumbbell-goblet-squat"],
        notes: "Keep it stable unless pain, equipment issues, or repeated stalls force the swap.",
      }),
      pe("lying-leg-curl", 3, 8, 12, 105, {
        restLabel: "90-120s",
        backups: ["seated-leg-curl", "cable-hamstring-curl", "dumbbell-leg-curl"],
      }),
      pe("45-degree-back-extension", 2, 10, 15, 90, {
        restLabel: "90s",
        backups: ["dumbbell-romanian-deadlift", "smith-machine-romanian-deadlift", "reverse-hyper"],
      }),
      pe("leg-extension", 2, 12, 15, 75, {
        restLabel: "60-90s",
        backups: ["bulgarian-split-squat", "feet-low-leg-press"],
      }),
      pe("seated-calf-raise", 2, 10, 15, 75, {
        restLabel: "60-90s",
        backups: ["standing-calf-raise", "leg-press-calf-raise"],
      }),
    ],
    cardio: {
      mode: "treadmill",
      minutes: 15,
      targetRpe: "5-6",
      preferred: "Incline treadmill walk",
      backup: "Controlled easy run",
      notes: "Controlled base work after legs. No interference heroics.",
    },
  },
  {
    id: "upper-density",
    dayOfWeek: 5,
    name: "Upper Density",
    focus: "V-taper, arms, core, and the hardest cardio finish",
    estimatedMinutes: 60,
    exercises: [
      pe("neutral-grip-lat-pulldown", 3, 8, 12, 120, {
        restLabel: "2m",
        backups: ["assisted-pull-up", "single-arm-lat-pulldown", "machine-high-row"],
        notes: "Lat-biased pull for width. Own the stretch and drive elbows down.",
      }),
      pe("machine-chest-press", 2, 8, 12, 105, {
        restLabel: "90-120s",
        backups: ["incline-dumbbell-press", "smith-machine-flat-press", "pec-deck-fly"],
      }),
      pe("single-arm-cable-row", 2, 10, 12, 105, {
        restLabel: "90-120s",
        backups: ["machine-row-neutral-grip", "seated-cable-row", "chest-supported-row"],
      }),
      pe("rear-delt-machine", 3, 15, 20, 75, {
        restLabel: "60-90s",
        backups: ["face-pull", "cable-rear-delt-fly", "chest-supported-rear-delt-row"],
      }),
      pe("rope-triceps-pressdown", 2, 10, 15, 75, {
        restLabel: "60-90s",
        backups: ["cable-triceps-pressdown", "assisted-dip", "close-grip-push-up"],
      }),
      pe("cable-curl", 2, 10, 15, 75, {
        restLabel: "60-90s",
        backups: ["preacher-curl-machine", "incline-dumbbell-curl", "machine-curl", "ez-bar-curl"],
      }),
      pe("hanging-knee-raise", 2, 10, 15, 60, {
        restLabel: "45-60s",
        backups: ["decline-bench-leg-raise", "captain-chair-knee-raise", "reverse-crunch", "cable-rope-crunch"],
      }),
    ],
    cardio: {
      mode: "stairmaster",
      minutes: 15,
      targetRpe: "8",
      preferred: "StairMaster",
      backup: "Treadmill hard finish",
      notes: "Very hard but controlled. Short phrases only; not an all-out RPE 9 burst.",
    },
  },
];

export function getWorkoutById(id: string) {
  return defaultWorkouts.find((workout) => workout.id === id);
}

export function getWorkoutForDay(dayOfWeek: number) {
  return defaultWorkouts.find((workout) => workout.dayOfWeek === dayOfWeek) ?? null;
}

export function getTodayWorkout(date = new Date()) {
  return getWorkoutForDay(date.getDay());
}

export function getNextWorkout(date = new Date()) {
  const today = date.getDay();
  const nextThisWeek = defaultWorkouts.find((workout) => workout.dayOfWeek > today);
  return nextThisWeek ?? defaultWorkouts[0];
}

export function isTrainingDay(date = new Date()) {
  return Boolean(getTodayWorkout(date));
}
