import { cache } from "react";
import { exerciseById, exerciseLibrary } from "@/lib/data/exercises";
import { weeklyTargets } from "@/lib/data/default-plan";
import { createClient } from "@/lib/supabase/server";
import { calculateEstimated1RM } from "@/lib/training/calculations";
import type { ExercisePerformanceSnapshot, MuscleGroup, PerformedSet } from "@/lib/training/types";

type SessionRow = {
  id: string;
  completed_at: string | null;
  created_at: string | null;
  duration_seconds: number | null;
  cardio_json: unknown;
  summary: unknown;
  ai_review: unknown;
};

type PerformedSetRow = {
  session_id: string | null;
  exercise_id: string | null;
  set_number: number | null;
  actual_weight_lb: number | string | null;
  actual_reps: number | null;
  completed: boolean | null;
};

type ExerciseRow = {
  id: string;
  name: string;
};

type InsightRow = {
  id: string;
  type: string | null;
  title: string | null;
  content: string | null;
  created_at: string | null;
};

type SnapshotRow = {
  exercise_id: string | null;
  last_weight_lb: number | string | null;
  last_reps: number | null;
  best_weight_lb: number | string | null;
  best_reps: number | null;
  best_estimated_1rm: number | string | null;
  stale_count: number | null;
};

export type VolumeKey = "chest" | "back" | "side_delts" | "rear_delts" | "triceps" | "biceps" | "quads" | "hamstrings";

export type DashboardData = {
  weekCompleted: number;
  weekPlanned: number;
  cardioCompletedMinutes: number;
  cardioTargetMinutes: number;
  muscleSets: Record<VolumeKey, number>;
  lastSummary: string;
  watchLift: string;
  topSignal: string;
  coachNote: string;
};

export type HistoryItem = {
  id: string;
  date: string;
  name: string;
  volume: string;
  result: string;
  tone: "PR" | "Watch" | "Solid";
};

export type InsightItem = {
  id: string;
  title: string;
  body: string;
  type: string;
};

const emptyMuscleSets: Record<VolumeKey, number> = {
  chest: 0,
  back: 0,
  side_delts: 0,
  rear_delts: 0,
  triceps: 0,
  biceps: 0,
  quads: 0,
  hamstrings: 0,
};

const exerciseByName = new Map(exerciseLibrary.map((exercise) => [exercise.name.toLowerCase(), exercise]));

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function toNumber(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function startOfWeek(date = new Date()) {
  const start = new Date(date);
  const day = start.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  start.setDate(start.getDate() + diff);
  start.setHours(0, 0, 0, 0);
  return start;
}

function formatShortDate(value: string | null) {
  const date = value ? new Date(value) : new Date();
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(date);
}

function formatVolume(value: number) {
  return `${Math.round(value).toLocaleString("en-US")} lb`;
}

function sessionName(session: SessionRow) {
  const summary = asRecord(session.summary);
  return typeof summary.workoutName === "string" ? summary.workoutName : "Workout";
}

function sessionSetCount(session: SessionRow, fallback = 0) {
  const summary = asRecord(session.summary);
  return typeof summary.setCount === "number" ? summary.setCount : fallback;
}

function sessionSkippedCount(session: SessionRow) {
  const summary = asRecord(session.summary);
  return typeof summary.skippedCount === "number" ? summary.skippedCount : 0;
}

function reviewText(session: SessionRow) {
  const review = asRecord(session.ai_review);
  if (typeof review.headline === "string" && review.headline) return review.headline;
  if (typeof review.summary === "string" && review.summary) return review.summary;
  return "";
}

function coachText(session: SessionRow) {
  const review = asRecord(session.ai_review);
  return typeof review.coachNote === "string" ? review.coachNote : "";
}

function reviewHasPr(session: SessionRow) {
  const review = asRecord(session.ai_review);
  return Array.isArray(review.prs) && review.prs.length > 0;
}

function groupSetsBySession(sets: PerformedSetRow[]) {
  const grouped = new Map<string, PerformedSetRow[]>();
  for (const set of sets) {
    if (!set.session_id) continue;
    const sessionSets = grouped.get(set.session_id);
    if (sessionSets) {
      sessionSets.push(set);
    } else {
      grouped.set(set.session_id, [set]);
    }
  }
  return grouped;
}

function volumeForSets(sets: PerformedSetRow[]) {
  return sets.reduce((total, set) => {
    if (set.completed === false) return total;
    return total + toNumber(set.actual_weight_lb) * toNumber(set.actual_reps);
  }, 0);
}

function displayMuscle(muscle: MuscleGroup): VolumeKey | null {
  if (muscle === "lats" || muscle === "upper_back" || muscle === "back") return "back";
  if (muscle in emptyMuscleSets) return muscle as VolumeKey;
  return null;
}

function calculateLiveMuscleSets(sets: PerformedSetRow[], exercisesByDbId: Map<string, ExerciseRow>) {
  const totals = { ...emptyMuscleSets };

  for (const set of sets) {
    if (set.completed === false || !set.exercise_id) continue;
    const dbExercise = exercisesByDbId.get(set.exercise_id);
    if (!dbExercise) continue;
    const localExercise = exerciseByName.get(dbExercise.name.toLowerCase());
    if (!localExercise) continue;

    for (const muscle of localExercise.primaryMuscles) {
      const key = displayMuscle(muscle);
      if (key) totals[key] += 1;
    }
  }

  return totals;
}

const getAuthedSupabase = cache(async () => {
  const supabase = await createClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user ? { supabase, user } : null;
});

async function getExerciseRowsById(supabase: Awaited<ReturnType<typeof createClient>>, ids: string[]) {
  if (!supabase || ids.length === 0) return new Map<string, ExerciseRow>();

  const { data } = await supabase.from("exercise_library").select("id,name").in("id", ids);
  return new Map(((data ?? []) as ExerciseRow[]).map((exercise) => [exercise.id, exercise]));
}

async function getSetsForSessions(supabase: Awaited<ReturnType<typeof createClient>>, sessionIds: string[]) {
  if (!supabase || sessionIds.length === 0) return [] as PerformedSetRow[];

  const { data } = await supabase
    .from("performed_sets")
    .select("session_id,exercise_id,set_number,actual_weight_lb,actual_reps,completed")
    .in("session_id", sessionIds);

  return (data ?? []) as PerformedSetRow[];
}

export async function fetchUserPerformanceSnapshots(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  userId: string,
): Promise<Record<string, ExercisePerformanceSnapshot>> {
  const { data } = await supabase
    .from("exercise_performance_snapshots")
    .select("exercise_id,last_weight_lb,last_reps,best_weight_lb,best_reps,best_estimated_1rm,stale_count")
    .eq("user_id", userId);

  const rows = (data ?? []) as SnapshotRow[];
  const exercisesByDbId = await getExerciseRowsById(
    supabase,
    rows.map((row) => row.exercise_id).filter(Boolean) as string[],
  );
  const snapshots: Record<string, ExercisePerformanceSnapshot> = {};

  for (const row of rows) {
    if (!row.exercise_id) continue;
    const dbExercise = exercisesByDbId.get(row.exercise_id);
    const localExercise = dbExercise ? exerciseByName.get(dbExercise.name.toLowerCase()) : null;
    if (!localExercise) continue;

    snapshots[localExercise.id] = {
      exerciseId: localExercise.id,
      lastWeightLb: toNumber(row.last_weight_lb),
      lastReps: row.last_reps ?? 0,
      bestWeightLb: toNumber(row.best_weight_lb),
      bestReps: row.best_reps ?? 0,
      bestEstimated1RM: toNumber(row.best_estimated_1rm),
      staleCount: row.stale_count ?? 0,
    };
  }

  return snapshots;
}

export async function getUserPerformanceSnapshots(): Promise<Record<string, ExercisePerformanceSnapshot>> {
  const auth = await getAuthedSupabase();
  return auth ? fetchUserPerformanceSnapshots(auth.supabase, auth.user.id) : {};
}

export async function getDashboardData(): Promise<DashboardData> {
  const base: DashboardData = {
    weekCompleted: 0,
    weekPlanned: 5,
    cardioCompletedMinutes: 0,
    cardioTargetMinutes: weeklyTargets.cardio.min,
    muscleSets: { ...emptyMuscleSets },
    lastSummary: "No completed workout logged yet. Start today and this will become real.",
    watchLift: "Stale-lift detection starts after you log repeated exposures.",
    topSignal: "PR tracking starts after your first saved workout.",
    coachNote: "First mission: log clean sets. VizGrind gets sharper after your real history exists.",
  };

  const auth = await getAuthedSupabase();
  if (!auth) return base;

  const weekStart = startOfWeek().toISOString();
  const [weekResult, latestResult] = await Promise.all([
    auth.supabase
      .from("workout_sessions")
      .select("id,completed_at,created_at,duration_seconds,cardio_json,summary,ai_review")
      .eq("user_id", auth.user.id)
      .gte("completed_at", weekStart)
      .order("completed_at", { ascending: false })
      .limit(20),
    auth.supabase
      .from("workout_sessions")
      .select("id,completed_at,created_at,duration_seconds,cardio_json,summary,ai_review")
      .eq("user_id", auth.user.id)
      .order("completed_at", { ascending: false })
      .limit(1),
  ]);
  const weekData = weekResult.data;
  const weekSessions = (weekData ?? []) as SessionRow[];
  const latestData = latestResult.data;
  const latest = ((latestData ?? []) as SessionRow[])[0];

  const sets = await getSetsForSessions(
    auth.supabase,
    weekSessions.map((session) => session.id),
  );
  const exercisesByDbId = await getExerciseRowsById(
    auth.supabase,
    sets.map((set) => set.exercise_id).filter(Boolean) as string[],
  );

  const cardioCompletedMinutes = weekSessions.reduce((total, session) => {
    const cardio = asRecord(session.cardio_json);
    return total + (cardio.completed === true ? toNumber(cardio.minutes) : 0);
  }, 0);

  if (!latest) {
    return { ...base, weekCompleted: weekSessions.length, cardioCompletedMinutes };
  }

  const latestSets = groupSetsBySession(sets).get(latest.id) ?? [];
  const latestReview = reviewText(latest);
  const latestCoach = coachText(latest);
  const setCount = sessionSetCount(latest, latestSets.length);
  const skippedCount = sessionSkippedCount(latest);

  return {
    ...base,
    weekCompleted: weekSessions.length,
    cardioCompletedMinutes,
    muscleSets: calculateLiveMuscleSets(sets, exercisesByDbId),
    lastSummary:
      latestReview ||
      `${sessionName(latest)} logged ${setCount} sets${skippedCount ? ` with ${skippedCount} skip${skippedCount === 1 ? "" : "s"}` : ""}.`,
    topSignal: reviewHasPr(latest) ? "Latest session included a saved PR signal." : "No PR flagged yet. Keep logging clean sets.",
    coachNote: latestCoach || base.coachNote,
  };
}

export async function getHistoryItems(limit = 20): Promise<HistoryItem[]> {
  const auth = await getAuthedSupabase();
  if (!auth) return [];

  const { data } = await auth.supabase
    .from("workout_sessions")
    .select("id,completed_at,created_at,duration_seconds,cardio_json,summary,ai_review")
    .eq("user_id", auth.user.id)
    .order("completed_at", { ascending: false })
    .limit(limit);
  const sessions = (data ?? []) as SessionRow[];
  const sets = await getSetsForSessions(
    auth.supabase,
    sessions.map((session) => session.id),
  );
  const setsBySession = groupSetsBySession(sets);

  return sessions.map((session) => {
    const sessionSets = setsBySession.get(session.id) ?? [];
    const skippedCount = sessionSkippedCount(session);
    const result = reviewText(session) || `${sessionSetCount(session, sessionSets.length)} saved sets`;
    return {
      id: session.id,
      date: formatShortDate(session.completed_at ?? session.created_at),
      name: sessionName(session),
      volume: formatVolume(volumeForSets(sessionSets)),
      result,
      tone: reviewHasPr(session) ? "PR" : skippedCount ? "Watch" : "Solid",
    };
  });
}

export async function getInsightItems(limit = 20): Promise<InsightItem[]> {
  const auth = await getAuthedSupabase();
  if (!auth) return [];

  const { data } = await auth.supabase
    .from("ai_insights")
    .select("id,type,title,content,created_at")
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false })
    .limit(limit);

  return ((data ?? []) as InsightRow[]).map((insight) => ({
    id: insight.id,
    title: insight.title || "Saved coach signal",
    body: insight.content || "No detail saved for this signal.",
    type: insight.type || "Insight",
  }));
}

export function buildSnapshotsFromSets(args: {
  sets: PerformedSet[];
  existing: Record<string, ExercisePerformanceSnapshot | undefined>;
}) {
  const next: Record<string, ExercisePerformanceSnapshot> = {};
  const grouped = new Map<string, PerformedSet[]>();

  for (const set of args.sets) {
    if (set.completed === false) continue;
    const exerciseSets = grouped.get(set.exerciseId);
    if (exerciseSets) {
      exerciseSets.push(set);
    } else {
      grouped.set(set.exerciseId, [set]);
    }
  }

  for (const [exerciseId, exerciseSets] of grouped.entries()) {
    const existing = args.existing[exerciseId];
    const last = exerciseSets[exerciseSets.length - 1];
    const best = exerciseSets.reduce((currentBest, set) => {
      if (set.actualWeightLb > currentBest.actualWeightLb) return set;
      if (set.actualWeightLb === currentBest.actualWeightLb && set.actualReps > currentBest.actualReps) return set;
      return currentBest;
    }, exerciseSets[0]);
    const bestEstimated1RM = Math.max(
      ...exerciseSets.map((set) => calculateEstimated1RM(set.actualWeightLb, set.actualReps) ?? 0),
      existing?.bestEstimated1RM ?? 0,
    );
    const improved =
      !existing ||
      best.actualWeightLb > existing.bestWeightLb ||
      (best.actualWeightLb === existing.bestWeightLb && best.actualReps > existing.bestReps) ||
      bestEstimated1RM > existing.bestEstimated1RM;

    next[exerciseId] = {
      exerciseId,
      lastWeightLb: last.actualWeightLb,
      lastReps: last.actualReps,
      bestWeightLb:
        !existing || best.actualWeightLb > existing.bestWeightLb
          ? best.actualWeightLb
          : existing.bestWeightLb,
      bestReps:
        !existing || best.actualWeightLb > existing.bestWeightLb
          ? best.actualReps
          : best.actualWeightLb === existing.bestWeightLb
            ? Math.max(best.actualReps, existing.bestReps)
            : existing.bestReps,
      bestEstimated1RM,
      staleCount: improved ? 0 : (existing?.staleCount ?? 0) + 1,
    };
  }

  return next;
}
