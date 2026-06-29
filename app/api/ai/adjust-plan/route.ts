import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { callStructuredOpenAI } from "@/lib/ai/openai";
import { jsonSchemas, planAdjustmentSchema } from "@/lib/ai/schemas";
import { coachSystemPrompt } from "@/lib/ai/prompts";
import { guardApiRequest, jsonRequestError, readJsonBody } from "@/lib/security/api";

export async function POST(request: Request) {
  const guard = await guardApiRequest(request, { scope: "ai:adjust-plan", limit: 8, windowMs: 60_000 });
  if (guard.response) return guard.response;

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody<Record<string, unknown>>(request, 48_000);
  } catch (error) {
    return jsonRequestError(error);
  }

  const fallback = {
    shouldAdjust: false,
    reason: "No deterministic trigger requires a plan change yet.",
    changes: [],
    requiresUserApproval: false,
  };

  const result = await callStructuredOpenAI({
    model: env.plannerModel,
    schemaName: "PlanAdjustment",
    jsonSchema: jsonSchemas.PlanAdjustment,
    system: coachSystemPrompt,
    input: body,
    fallback,
  });

  return NextResponse.json({ ...planAdjustmentSchema.parse(result.data), source: result.source });
}
