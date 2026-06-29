import { describe, expect, it } from "vitest";
import { defaultWorkouts, getNextWorkout, getTodayWorkout } from "@/lib/data/default-plan";
import { exerciseById } from "@/lib/data/exercises";
import {
  adaptNextWorkoutAfterMiss,
  calculateEstimated1RM,
  calculateVolumeLoad,
  calculateWeeklyMuscleSets,
  chooseExerciseSubstitution,
  detectPRs,
  detectStaleExercise,
  recommendNextWeight,
} from "@/lib/training/calculations";
import type { PerformedSet } from "@/lib/training/types";

describe("training calculations", () => {
  it("calculates volume load from completed sets only", () => {
    expect(
      calculateVolumeLoad([
        { actualWeightLb: 100, actualReps: 8 },
        { actualWeightLb: 100, actualReps: 7 },
        { actualWeightLb: 100, actualReps: 1, completed: false },
      ]),
    ).toBe(1500);
  });

  it("calculates e1RM only for valid rep ranges", () => {
    expect(calculateEstimated1RM(200, 6)).toBe(240);
    expect(calculateEstimated1RM(200, 13)).toBeNull();
    expect(calculateEstimated1RM(0, 6)).toBeNull();
  });

  it("recommends double progression load jumps after every set hits the top range", () => {
    const exercise = exerciseById.get("smith-machine-flat-press");
    expect(exercise).toBeDefined();

    const recommendation = recommendNextWeight({
      exercise: exercise!,
      targetRepsMin: 5,
      targetRepsMax: 8,
      sets: [
        set("smith-machine-flat-press", 185, 8, 1),
        set("smith-machine-flat-press", 185, 8, 2),
        set("smith-machine-flat-press", 185, 8, 3),
      ],
    });

    expect(recommendation.action).toBe("increase_load");
    expect(recommendation.nextWeightLb).toBe(190);
  });

  it("holds weight when reps have not earned the jump", () => {
    const exercise = exerciseById.get("cable-lateral-raise")!;
    const recommendation = recommendNextWeight({
      exercise,
      targetRepsMin: 12,
      targetRepsMax: 20,
      sets: [set("cable-lateral-raise", 17.5, 20, 1), set("cable-lateral-raise", 17.5, 16, 2)],
    });

    expect(recommendation.action).toBe("hold_load");
    expect(recommendation.nextWeightLb).toBe(17.5);
  });

  it("detects PRs against stored snapshots", () => {
    const prs = detectPRs(
      [set("incline-smith-press", 170, 9, 1), set("incline-smith-press", 170, 8, 2)],
      {
        "incline-smith-press": {
          exerciseId: "incline-smith-press",
          lastWeightLb: 165,
          lastReps: 8,
          bestWeightLb: 165,
          bestReps: 8,
          bestEstimated1RM: 209,
          staleCount: 0,
        },
      },
    );

    expect(prs.some((pr) => pr.type === "weight")).toBe(true);
    expect(prs.some((pr) => pr.type === "estimated_1rm")).toBe(true);
  });

  it("counts weekly hard sets by primary muscle", () => {
    const totals = calculateWeeklyMuscleSets([
      set("smith-machine-flat-press", 185, 8, 1),
      set("smith-machine-flat-press", 185, 8, 2),
      set("cable-lateral-raise", 20, 14, 1),
    ]);

    expect(totals.chest).toBe(2);
    expect(totals.side_delts).toBe(1);
  });

  it("detects stale exercises after three flat exposures", () => {
    const stale = detectStaleExercise([
      { weightLb: 100, reps: [10, 9], volumeLoad: 1900, maxEstimated1RM: 133 },
      { weightLb: 100, reps: [9, 9], volumeLoad: 1800, maxEstimated1RM: 130 },
      { weightLb: 100, reps: [9, 8], volumeLoad: 1700, maxEstimated1RM: 130 },
    ]);

    expect(stale.stale).toBe(true);
  });

  it("ranks busy gym substitutions by muscle, movement, and explicit preference hints", () => {
    const lowerHypertrophy = defaultWorkouts.find((workout) => workout.id === "lower-hypertrophy")!;
    const hackSquat = lowerHypertrophy.exercises[0];
    const swaps = chooseExerciseSubstitution("hack-squat", 5, hackSquat.backupExerciseIds).map((swap) => swap.exercise.id);

    expect(swaps.slice(0, 4)).toEqual([
      "smith-machine-squat",
      "leg-press",
      "pendulum-squat",
      "dumbbell-goblet-squat",
    ]);
  });

  it("adapts a missed Thursday lower day without doubling Friday", () => {
    const lower = defaultWorkouts.find((workout) => workout.id === "lower-hypertrophy")!;
    const upperDensity = defaultWorkouts.find((workout) => workout.id === "upper-density")!;
    const adaptation = adaptNextWorkoutAfterMiss({ missedWorkout: lower, nextWorkout: upperDensity });

    expect(adaptation.mode).toBe("recover_missed_lower");
    expect(adaptation.addedExercises).toEqual(["seated-leg-curl"]);
  });

  it("keeps weekends free and points to the next planned lift", () => {
    const saturday = new Date("2026-06-27T12:00:00-04:00");

    expect(getTodayWorkout(saturday)).toBeNull();
    expect(getNextWorkout(saturday).id).toBe("upper-strength");
  });

  it("uses the research-backed 5-day athletic aesthetic plan as the default", () => {
    expect(defaultWorkouts.map((workout) => workout.id)).toEqual([
      "upper-strength",
      "lower-strength",
      "upper-hypertrophy",
      "lower-hypertrophy",
      "upper-density",
    ]);
    expect(defaultWorkouts.reduce((total, workout) => total + workout.cardio.minutes, 0)).toBe(75);

    for (const workout of defaultWorkouts) {
      expect(workout.estimatedMinutes).toBe(60);
      expect(workout.cardio.targetRpe).toBeTruthy();
      for (const planned of workout.exercises) {
        expect(exerciseById.get(planned.exerciseId), planned.exerciseId).toBeDefined();
        expect(planned.backupExerciseIds?.length, planned.exerciseId).toBeGreaterThan(0);
        for (const backupId of planned.backupExerciseIds ?? []) {
          expect(exerciseById.get(backupId), backupId).toBeDefined();
        }
      }
    }
  });
});

function set(exerciseId: string, actualWeightLb: number, actualReps: number, setNumber: number): PerformedSet {
  return { exerciseId, actualWeightLb, actualReps, setNumber, completed: true };
}
