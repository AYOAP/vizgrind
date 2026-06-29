import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { callStructuredOpenAI } from "@/lib/ai/openai";
import { coachSystemPrompt } from "@/lib/ai/prompts";
import { jsonSchemas, weeklyReviewSchema } from "@/lib/ai/schemas";
import { guardApiRequest, jsonRequestError, readJsonBody } from "@/lib/security/api";

export async function POST(request: Request) {
  const guard = await guardApiRequest(request, { scope: "ai:weekly-review", limit: 8, windowMs: 60_000 });
  if (guard.response) return guard.response;

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody<Record<string, unknown>>(request, 48_000);
  } catch (error) {
    return jsonRequestError(error);
  }

  const fallback = weeklyReviewSchema.parse({
    headline: "Week saved. Keep logging so the signal gets sharper.",
    sessionsCompleted: body.sessionsCompleted ?? 3,
    sessionsPlanned: body.sessionsPlanned ?? 5,
    volumeNotes: ["Not enough verified history for detailed volume claims yet."],
    liftsProgressing: [],
    liftsStale: [],
    cardioCompletedMinutes: body.cardioCompletedMinutes ?? 0,
    recommendedChanges: ["Keep the plan stable until repeated logged sessions show a real pattern."],
    nextWeekFocus: "Log clean sets and let the data prove what should change.",
    coachNote: "No fake victory lap. Get the reps in, save the session, and the app will earn better advice.",
  });

  const result = await callStructuredOpenAI({
    model: env.coachModel,
    schemaName: "WeeklyReview",
    jsonSchema: jsonSchemas.WeeklyReview,
    system: coachSystemPrompt,
    input: { ...body, deterministicFallback: fallback },
    fallback,
  });

  return NextResponse.json({ ...weeklyReviewSchema.parse(result.data), source: result.source });
}
