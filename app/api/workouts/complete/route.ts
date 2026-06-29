import { NextResponse } from "next/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { z } from "zod";
import { buildSnapshotsFromSets, fetchUserPerformanceSnapshots } from "@/lib/data/live";
import { env } from "@/lib/env";
import { exerciseById, exerciseLibrary } from "@/lib/data/exercises";
import { createClient as createServerSupabaseClient } from "@/lib/supabase/server";
import { guardApiRequest, jsonError, jsonRequestError, readJsonBody } from "@/lib/security/api";

const performedSetSchema = z.object({
  exerciseId: z.string(),
  setNumber: z.number().int().positive(),
  targetRepsMin: z.number().int().optional(),
  targetRepsMax: z.number().int().optional(),
  actualWeightLb: z.number().nonnegative(),
  actualReps: z.number().int().nonnegative(),
  optionalEffort: z.enum(["easy", "solid", "maxed", "pain"]).optional(),
  completed: z.boolean().optional(),
  notes: z.string().optional(),
});

const completeWorkoutSchema = z.object({
  sessionId: z.string(),
  workoutId: z.string(),
  workoutName: z.string(),
  startedAt: z.string(),
  durationSeconds: z.number().int().nonnegative(),
  sets: z.array(performedSetSchema),
  skipped: z.array(z.object({ exerciseId: z.string(), reason: z.string() })).default([]),
  substitutions: z
    .array(
      z.object({
        plannedExerciseId: z.string(),
        originalExerciseId: z.string(),
        substituteExerciseId: z.string(),
      }),
    )
    .default([]),
  review: z.unknown(),
  cardio: z
    .object({
      mode: z.string(),
      minutes: z.number(),
      targetRpe: z.string().optional(),
      notes: z.string(),
      preferred: z.string().optional(),
      backup: z.string().optional(),
      completed: z.boolean().optional(),
      status: z.enum(["pending", "completed", "skipped"]).optional(),
      intensity: z.enum(["not_logged", "too_easy", "matched", "too_hard"]).optional(),
    })
    .optional(),
});

export async function POST(request: Request) {
  const guard = await guardApiRequest(request, { scope: "data:workout-complete", limit: 20, windowMs: 60_000 });
  if (guard.response) return guard.response;

  let rawBody: unknown;
  try {
    rawBody = await readJsonBody(request, 160_000);
  } catch (error) {
    return jsonRequestError(error);
  }

  const parsedBody = completeWorkoutSchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return jsonError("Invalid workout payload.", 400);
  }

  const body = parsedBody.data;
  const supabase = await createServerSupabaseClient();

  if (!supabase) {
    return NextResponse.json({
      persisted: false,
      mode: "local",
      message: "Saved on this device. Add Supabase env vars to sync authenticated sessions.",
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
        message: "Workout stayed local because there is no authenticated Supabase session.",
      },
      { status: 401 },
    );
  }

  const exerciseNames = Array.from(
    new Set(
      [...body.sets.map((set) => set.exerciseId), ...body.skipped.map((skip) => skip.exerciseId)]
        .map((id) => exerciseById.get(id)?.name)
        .filter(Boolean) as string[],
    ),
  );

  const syncError = await syncExerciseLibraryRows(exerciseNames);
  if (syncError) {
    return NextResponse.json({ persisted: false, mode: "error", message: syncError }, { status: 500 });
  }

  const { data: dbExercises, error: exerciseError } = await supabase
    .from("exercise_library")
    .select("id,name")
    .in("name", exerciseNames);

  if (exerciseError) {
    return NextResponse.json({ persisted: false, mode: "error", message: exerciseError.message }, { status: 500 });
  }

  const exerciseIdByName = new Map((dbExercises ?? []).map((exercise) => [exercise.name, exercise.id]));
  const toDbExerciseId = (slug: string) => {
    const name = exerciseById.get(slug)?.name;
    return name ? exerciseIdByName.get(name) ?? null : null;
  };

  const { data: session, error: sessionError } = await supabase
    .from("workout_sessions")
    .insert({
      user_id: user.id,
      started_at: body.startedAt,
      completed_at: new Date().toISOString(),
      status: "completed",
      duration_seconds: body.durationSeconds,
      cardio_json: body.cardio ?? {},
      summary: {
        localSessionId: body.sessionId,
        workoutId: body.workoutId,
        workoutName: body.workoutName,
        setCount: body.sets.length,
        skippedCount: body.skipped.length,
        substitutionCount: body.substitutions.length,
        substitutions: body.substitutions,
      },
      ai_review: body.review,
    })
    .select("id")
    .single();

  if (sessionError) {
    return NextResponse.json({ persisted: false, mode: "error", message: sessionError.message }, { status: 500 });
  }

  if (body.sets.length > 0) {
    const { error: setsError } = await supabase.from("performed_sets").insert(
      body.sets.map((set) => ({
        user_id: user.id,
        session_id: session.id,
        exercise_id: toDbExerciseId(set.exerciseId),
        set_number: set.setNumber,
        target_reps_min: set.targetRepsMin,
        target_reps_max: set.targetRepsMax,
        actual_weight_lb: set.actualWeightLb,
        actual_reps: set.actualReps,
        optional_effort: set.optionalEffort,
        completed: set.completed ?? true,
        notes: set.notes,
      })),
    );

    if (setsError) {
      return NextResponse.json({ persisted: false, mode: "error", message: setsError.message }, { status: 500 });
    }

    const existingSnapshots = await fetchUserPerformanceSnapshots(supabase, user.id);
    const snapshots = buildSnapshotsFromSets({ sets: body.sets, existing: existingSnapshots });
    const snapshotRows = Object.values(snapshots)
      .map((snapshot) => ({
        user_id: user.id,
        exercise_id: toDbExerciseId(snapshot.exerciseId),
        last_weight_lb: snapshot.lastWeightLb,
        last_reps: snapshot.lastReps,
        best_weight_lb: snapshot.bestWeightLb,
        best_reps: snapshot.bestReps,
        best_estimated_1rm: snapshot.bestEstimated1RM,
        stale_count: snapshot.staleCount,
      }))
      .filter((snapshot) => snapshot.exercise_id);

    if (snapshotRows.length > 0) {
      const { error: snapshotError } = await supabase
        .from("exercise_performance_snapshots")
        .upsert(snapshotRows, { onConflict: "user_id,exercise_id" });

      if (snapshotError) {
        return NextResponse.json({ persisted: false, mode: "error", message: snapshotError.message }, { status: 500 });
      }
    }
  }

  if (body.skipped.length > 0) {
    const { error: skippedError } = await supabase.from("skipped_items").insert(
      body.skipped.map((skip) => ({
        user_id: user.id,
        session_id: session.id,
        exercise_id: toDbExerciseId(skip.exerciseId),
        reason: skip.reason,
      })),
    );

    if (skippedError) {
      return NextResponse.json({ persisted: false, mode: "error", message: skippedError.message }, { status: 500 });
    }
  }

  await supabase.from("ai_insights").insert({
    user_id: user.id,
    type: "session_review",
    title: body.workoutName,
    content: typeof body.review === "object" && body.review && "coachNote" in body.review ? String(body.review.coachNote) : "",
    data: body.review,
  });

  return NextResponse.json({ persisted: true, mode: "supabase", sessionId: session.id });
}

async function syncExerciseLibraryRows(exerciseNames: string[]) {
  if (!env.supabaseUrl || !env.supabaseSecretKey || exerciseNames.length === 0) return null;

  const requestedNames = new Set(exerciseNames);
  const rows = exerciseLibrary
    .filter((exercise) => requestedNames.has(exercise.name))
    .map((exercise) => ({
      name: exercise.name,
      primary_muscles: exercise.primaryMuscles,
      secondary_muscles: exercise.secondaryMuscles,
      equipment: exercise.equipment,
      movement_pattern: exercise.movementPattern,
      difficulty: exercise.difficulty,
      user_preference_score: exercise.userPreferenceScore,
      awkwardness_score: exercise.awkwardnessScore,
      setup_time_score: exercise.setupTimeScore,
      crowded_gym_score: exercise.crowdedGymScore,
      instructions: exercise.instructions,
      default_rest_seconds: exercise.defaultRestSeconds,
      contraindications: exercise.contraindications,
    }));

  if (rows.length === 0) return null;

  const service = createServiceClient(env.supabaseUrl, env.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await service.from("exercise_library").upsert(rows, { onConflict: "name" });
  return error ? `Could not sync exercise library before saving: ${error.message}` : null;
}
