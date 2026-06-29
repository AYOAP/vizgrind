import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { callStructuredOpenAI } from "@/lib/ai/openai";
import { coachSystemPrompt } from "@/lib/ai/prompts";
import { coachNoteSchema, jsonSchemas } from "@/lib/ai/schemas";
import { guardApiRequest, jsonRequestError, readJsonBody } from "@/lib/security/api";

export async function POST(request: Request) {
  const guard = await guardApiRequest(request, { scope: "ai:coach-note", limit: 24, windowMs: 60_000 });
  if (guard.response) return guard.response;

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody<Record<string, unknown>>(request, 24_000);
  } catch (error) {
    return jsonRequestError(error);
  }

  const pain = JSON.stringify(body).toLowerCase().includes("pain");
  const fallback = coachNoteSchema.parse({
    note: pain
      ? "Pain changes the rules. Stop the risky movement, swap clean, and do not make the app argue with your joints."
      : "You do not need fluff. Log clean sets, beat reps where the range allows it, then earn the jump.",
    riskWarnings: pain ? ["Pain was mentioned. Avoid load escalation until movement is clean."] : [],
  });

  const result = await callStructuredOpenAI({
    model: env.coachModel,
    schemaName: "CoachNote",
    jsonSchema: jsonSchemas.CoachNote,
    system: coachSystemPrompt,
    input: { ...body, deterministicFallback: fallback },
    fallback,
  });

  return NextResponse.json({ ...coachNoteSchema.parse(result.data), source: result.source });
}
