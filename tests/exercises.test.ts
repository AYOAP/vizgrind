import { describe, expect, it } from "vitest";
import { exerciseLibrary } from "@/lib/data/exercises";

describe("exercise library", () => {
  it("seeds at least 100 exercises across the requested training categories", () => {
    expect(exerciseLibrary.length).toBeGreaterThanOrEqual(100);

    const muscles = new Set(exerciseLibrary.flatMap((exercise) => exercise.primaryMuscles));
    for (const muscle of [
      "chest",
      "lats",
      "upper_back",
      "side_delts",
      "rear_delts",
      "quads",
      "hamstrings",
      "glutes",
      "calves",
      "biceps",
      "triceps",
      "abs",
      "cardio",
    ]) {
      expect(muscles.has(muscle as never)).toBe(true);
    }
  });
});
