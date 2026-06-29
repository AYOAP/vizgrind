import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { guardApiRequest, jsonError, jsonRequestError, readJsonBody } from "@/lib/security/api";

const settingsSchema = z.object({
  name: z.string().min(1),
  weightLb: z.number().positive(),
  workoutMinutes: z.number().int().positive(),
  profanityEnabled: z.boolean(),
  optionalEffortEnabled: z.boolean(),
  crowdedGym: z.boolean(),
  accountabilityTone: z.string().min(1),
});

export async function POST(request: Request) {
  const guard = await guardApiRequest(request, { scope: "data:settings", limit: 12, windowMs: 60_000 });
  if (guard.response) return guard.response;

  let rawBody: unknown;
  try {
    rawBody = await readJsonBody(request, 16_000);
  } catch (error) {
    return jsonRequestError(error);
  }

  const parsedBody = settingsSchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return jsonError("Invalid settings payload.", 400);
  }

  const body = parsedBody.data;
  const supabase = await createClient();

  if (!supabase) {
    return NextResponse.json({
      persisted: false,
      mode: "local",
      message: "Saved on this device. Add Supabase env vars to sync settings.",
    });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      {
        persisted: false,
        mode: "unauthenticated",
        message: "Settings stayed local because there is no authenticated Supabase session.",
      },
      { status: 401 },
    );
  }

  const { error: profileError } = await supabase.from("profiles").upsert({
    id: user.id,
    name: body.name,
    weight_lb: body.weightLb,
    accountability_tone: body.accountabilityTone,
    preferences: {
      workout_minutes: body.workoutMinutes,
      gym_mode: body.crowdedGym ? "crowded" : "normal",
    },
  });

  if (profileError) {
    return NextResponse.json({ persisted: false, mode: "error", message: profileError.message }, { status: 500 });
  }

  const { error: settingsError } = await supabase.from("user_settings").upsert(
    {
      user_id: user.id,
      profanity_enabled: body.profanityEnabled,
      optional_effort_enabled: body.optionalEffortEnabled,
      streaks_enabled: false,
      nutrition_enabled: false,
    },
    { onConflict: "user_id" },
  );

  if (settingsError) {
    return NextResponse.json({ persisted: false, mode: "error", message: settingsError.message }, { status: 500 });
  }

  return NextResponse.json({ persisted: true, mode: "supabase" });
}
