import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { jsonSchemas, sessionReviewSchema } from "@/lib/ai/schemas";
import { callStructuredOpenAI } from "@/lib/ai/openai";
import { coachSystemPrompt } from "@/lib/ai/prompts";
import { defaultWorkouts } from "@/lib/data/default-plan";
import { getUserPerformanceSnapshots } from "@/lib/data/live";
import { generateDeterministicSessionReview } from "@/lib/training/session-review";
import { guardApiRequest, jsonRequestError, readJsonBody } from "@/lib/security/api";

export async function POST(request: Request) {
  const guard = await guardApiRequest(request, { scope: "ai:session-review", limit: 18, windowMs: 60_000 });
  if (guard.response) return guard.response;

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody<Record<string, unknown>>(request, 48_000);
  } catch (error) {
    return jsonRequestError(error);
  }

  const workout = defaultWorkouts.find((item) => item.id === body.workoutId) ?? defaultWorkouts[0];
  const snapshots = await getUserPerformanceSnapshots();
  const fallback = generateDeterministicSessionReview({
    workout,
    sets: Array.isArray(body.sets) ? body.sets : [],
    snapshots,
    exerciseOverrides:
      body.exerciseOverrides && typeof body.exerciseOverrides === "object" && !Array.isArray(body.exerciseOverrides)
        ? (body.exerciseOverrides as Record<string, string>)
        : undefined,
    cardio: body.cardio && typeof body.cardio === "object" && !Array.isArray(body.cardio)
      ? (body.cardio as Parameters<typeof generateDeterministicSessionReview>[0]["cardio"])
      : undefined,
  });

  const result = await callStructuredOpenAI({
    model: env.coachModel,
    schemaName: "SessionReview",
    jsonSchema: jsonSchemas.SessionReview,
    system: coachSystemPrompt,
    input: { ...body, deterministicFallback: fallback },
    fallback,
  });

  return NextResponse.json({ ...sessionReviewSchema.parse(result.data), source: result.source });
}
