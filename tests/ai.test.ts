import { describe, expect, it } from "vitest";
import { sessionReviewSchema, planAdjustmentSchema } from "@/lib/ai/schemas";

describe("AI structured schemas", () => {
  it("validates a session review JSON object", () => {
    const parsed = sessionReviewSchema.parse({
      headline: "Progression moved.",
      summary: "Incline moved, laterals held.",
      wins: ["Incline Smith added reps."],
      stalled: ["Cable lateral raise"],
      prs: [{ type: "reps_at_weight", exercise: "Incline Smith Press", detail: "165 x 9" }],
      nextWorkoutAdjustments: [
        { exercise: "Incline Smith Press", change: "Hold load", reason: "Earn the jump by topping the range." },
      ],
      coachNote: "Beat reps first, then earn the jump.",
      riskWarnings: [],
    });

    expect(parsed.prs[0].exercise).toBe("Incline Smith Press");
  });

  it("rejects unsupported plan adjustment changes", () => {
    expect(() =>
      planAdjustmentSchema.parse({
        shouldAdjust: true,
        reason: "Bad idea",
        changes: [
          {
            type: "randomize_everything",
            exercise: "All",
            oldValue: "stable plan",
            newValue: "noise",
            rationale: "Nope",
          },
        ],
        requiresUserApproval: true,
      }),
    ).toThrow();
  });
});
