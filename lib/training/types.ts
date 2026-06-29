export type MuscleGroup =
  | "chest"
  | "back"
  | "lats"
  | "upper_back"
  | "side_delts"
  | "rear_delts"
  | "front_delts"
  | "triceps"
  | "biceps"
  | "quads"
  | "hamstrings"
  | "glutes"
  | "calves"
  | "abs"
  | "cardio"
  | "forearms"
  | "hip_flexors";

export type MovementPattern =
  | "horizontal_press"
  | "incline_press"
  | "fly"
  | "vertical_press"
  | "lateral_raise"
  | "rear_delt"
  | "vertical_pull"
  | "horizontal_pull"
  | "straight_arm_pull"
  | "curl"
  | "triceps_extension"
  | "squat"
  | "leg_press"
  | "hinge"
  | "lunge"
  | "knee_extension"
  | "knee_flexion"
  | "calf_raise"
  | "spinal_flexion"
  | "hip_flexion"
  | "anti_extension"
  | "conditioning";

export type EffortTag = "easy" | "solid" | "maxed" | "pain";

export type SkipReason =
  | "busy_equipment"
  | "pain"
  | "time"
  | "fatigue"
  | "did_not_want_to"
  | "other";

export type Exercise = {
  id: string;
  name: string;
  primaryMuscles: MuscleGroup[];
  secondaryMuscles: MuscleGroup[];
  equipment: string[];
  movementPattern: MovementPattern;
  difficulty: "easy" | "moderate" | "hard";
  userPreferenceScore: number;
  awkwardnessScore: number;
  setupTimeScore: number;
  crowdedGymScore: number;
  instructions: string;
  defaultRestSeconds: number;
  contraindications: string[];
};

export type PlannedExercise = {
  id: string;
  exerciseId: string;
  targetSets: number;
  targetRepsMin: number;
  targetRepsMax: number;
  targetRestSeconds: number;
  restLabel?: string;
  backupExerciseIds?: string[];
  notes?: string;
};

export type PlannedWorkout = {
  id: string;
  dayOfWeek: number;
  name: string;
  focus: string;
  estimatedMinutes: number;
  exercises: PlannedExercise[];
  cardio: {
    mode: "treadmill" | "stairmaster" | "bike" | "rower" | "optional";
    minutes: number;
    targetRpe: string;
    notes: string;
    preferred?: string;
    backup?: string;
  };
};

export type PerformedSet = {
  exerciseId: string;
  setNumber: number;
  targetRepsMin?: number;
  targetRepsMax?: number;
  actualWeightLb: number;
  actualReps: number;
  optionalEffort?: EffortTag;
  completed?: boolean;
  notes?: string;
};

export type ExercisePerformanceSnapshot = {
  exerciseId: string;
  lastWeightLb: number;
  lastReps: number;
  bestWeightLb: number;
  bestReps: number;
  bestEstimated1RM: number;
  staleCount: number;
};

export type PR = {
  type: "weight" | "reps_at_weight" | "volume" | "estimated_1rm";
  exercise: string;
  detail: string;
};
