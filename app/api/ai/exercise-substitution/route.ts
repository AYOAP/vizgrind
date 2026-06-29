import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { callStructuredOpenAI } from "@/lib/ai/openai";
import { coachSystemPrompt } from "@/lib/ai/prompts";
import { jsonSchemas, substitutionSchema } from "@/lib/ai/schemas";
import { exerciseById } from "@/lib/data/exercises";
import { chooseExerciseSubstitution } from "@/lib/training/calculations";
import { guardApiRequest, jsonRequestError, readJsonBody } from "@/lib/security/api";

export async function POST(request: Request) {
  const guard = await guardApiRequest(request, { scope: "ai:exercise-substitution", limit: 30, windowMs: 60_000 });
  if (guard.response) return guard.response;

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody<Record<string, unknown>>(request, 16_000);
  } catch (error) {
    return jsonRequestError(error);
  }

  const exerciseId = String(body.exerciseId ?? "");
  const exercise = exerciseById.get(exerciseId);
  const backupExerciseIds = Array.isArray(body.backupExerciseIds)
    ? body.backupExerciseIds.filter((id): id is string => typeof id === "string")
    : [];
  const fallback = substitutionSchema.parse({
    exercise: exercise?.name ?? exerciseId,
    substitutes: chooseExerciseSubstitution(exerciseId, 6, backupExerciseIds).map((swap) => ({
      name: swap.exercise.name,
      rank: swap.rank,
      reason: swap.reason,
    })),
  });

  const result = await callStructuredOpenAI({
    model: env.plannerModel,
    schemaName: "ExerciseSubstitution",
    jsonSchema: jsonSchemas.ExerciseSubstitution,
    system: coachSystemPrompt,
    input: { ...body, deterministicFallback: fallback },
    fallback,
  });

  return NextResponse.json({ ...substitutionSchema.parse(result.data), source: result.source });
}
