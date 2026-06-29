import { z } from "zod";

export const sessionReviewSchema = z.object({
  headline: z.string(),
  summary: z.string(),
  wins: z.array(z.string()),
  stalled: z.array(z.string()),
  prs: z.array(z.object({ type: z.string(), exercise: z.string(), detail: z.string() })),
  nextWorkoutAdjustments: z.array(
    z.object({
      exercise: z.string(),
      change: z.string(),
      reason: z.string(),
    }),
  ),
  coachNote: z.string(),
  riskWarnings: z.array(z.string()),
});

export const planAdjustmentSchema = z.object({
  shouldAdjust: z.boolean(),
  reason: z.string(),
  changes: z.array(
    z.object({
      type: z.enum([
        "increase_load",
        "hold_load",
        "reduce_load",
        "add_set",
        "remove_set",
        "swap_exercise",
        "change_rep_range",
        "deload",
      ]),
      exercise: z.string(),
      oldValue: z.string(),
      newValue: z.string(),
      rationale: z.string(),
    }),
  ),
  requiresUserApproval: z.boolean(),
});

export const substitutionSchema = z.object({
  exercise: z.string(),
  substitutes: z.array(z.object({ name: z.string(), rank: z.number(), reason: z.string() })),
});

export const coachNoteSchema = z.object({
  note: z.string(),
  riskWarnings: z.array(z.string()),
});

export const weeklyReviewSchema = z.object({
  headline: z.string(),
  sessionsCompleted: z.number(),
  sessionsPlanned: z.number(),
  volumeNotes: z.array(z.string()),
  liftsProgressing: z.array(z.string()),
  liftsStale: z.array(z.string()),
  cardioCompletedMinutes: z.number(),
  recommendedChanges: z.array(z.string()),
  nextWeekFocus: z.string(),
  coachNote: z.string(),
});

export const jsonSchemas = {
  SessionReview: {
    type: "object",
    additionalProperties: false,
    required: ["headline", "summary", "wins", "stalled", "prs", "nextWorkoutAdjustments", "coachNote", "riskWarnings"],
    properties: {
      headline: { type: "string" },
      summary: { type: "string" },
      wins: { type: "array", items: { type: "string" } },
      stalled: { type: "array", items: { type: "string" } },
      prs: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["type", "exercise", "detail"],
          properties: {
            type: { type: "string" },
            exercise: { type: "string" },
            detail: { type: "string" },
          },
        },
      },
      nextWorkoutAdjustments: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["exercise", "change", "reason"],
          properties: {
            exercise: { type: "string" },
            change: { type: "string" },
            reason: { type: "string" },
          },
        },
      },
      coachNote: { type: "string" },
      riskWarnings: { type: "array", items: { type: "string" } },
    },
  },
  PlanAdjustment: {
    type: "object",
    additionalProperties: false,
    required: ["shouldAdjust", "reason", "changes", "requiresUserApproval"],
    properties: {
      shouldAdjust: { type: "boolean" },
      reason: { type: "string" },
      changes: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["type", "exercise", "oldValue", "newValue", "rationale"],
          properties: {
            type: {
              enum: [
                "increase_load",
                "hold_load",
                "reduce_load",
                "add_set",
                "remove_set",
                "swap_exercise",
                "change_rep_range",
                "deload",
              ],
            },
            exercise: { type: "string" },
            oldValue: { type: "string" },
            newValue: { type: "string" },
            rationale: { type: "string" },
          },
        },
      },
      requiresUserApproval: { type: "boolean" },
    },
  },
  WeeklyReview: {
    type: "object",
    additionalProperties: false,
    required: [
      "headline",
      "sessionsCompleted",
      "sessionsPlanned",
      "volumeNotes",
      "liftsProgressing",
      "liftsStale",
      "cardioCompletedMinutes",
      "recommendedChanges",
      "nextWeekFocus",
      "coachNote",
    ],
    properties: {
      headline: { type: "string" },
      sessionsCompleted: { type: "number" },
      sessionsPlanned: { type: "number" },
      volumeNotes: { type: "array", items: { type: "string" } },
      liftsProgressing: { type: "array", items: { type: "string" } },
      liftsStale: { type: "array", items: { type: "string" } },
      cardioCompletedMinutes: { type: "number" },
      recommendedChanges: { type: "array", items: { type: "string" } },
      nextWeekFocus: { type: "string" },
      coachNote: { type: "string" },
    },
  },
  ExerciseSubstitution: {
    type: "object",
    additionalProperties: false,
    required: ["exercise", "substitutes"],
    properties: {
      exercise: { type: "string" },
      substitutes: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["name", "rank", "reason"],
          properties: {
            name: { type: "string" },
            rank: { type: "number" },
            reason: { type: "string" },
          },
        },
      },
    },
  },
  CoachNote: {
    type: "object",
    additionalProperties: false,
    required: ["note", "riskWarnings"],
    properties: {
      note: { type: "string" },
      riskWarnings: { type: "array", items: { type: "string" } },
    },
  },
};
