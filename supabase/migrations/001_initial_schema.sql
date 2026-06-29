create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  birthday date,
  age int,
  sex text,
  height_inches numeric,
  weight_lb numeric,
  estimated_body_fat_min numeric,
  estimated_body_fat_max numeric,
  physique_description text,
  primary_goal text,
  secondary_goals jsonb default '[]'::jsonb,
  preferences jsonb default '{}'::jsonb,
  accountability_tone text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.user_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  units text default 'lb',
  dark_mode boolean default true,
  profanity_enabled boolean default true,
  streaks_enabled boolean default false,
  nutrition_enabled boolean default false,
  optional_effort_enabled boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (user_id)
);

create table if not exists public.equipment_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text,
  equipment jsonb default '[]'::jsonb,
  crowded_gym boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (user_id, name)
);

create table if not exists public.exercise_library (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  primary_muscles text[] default '{}',
  secondary_muscles text[] default '{}',
  equipment text[] default '{}',
  movement_pattern text,
  difficulty text,
  user_preference_score int default 0,
  awkwardness_score int default 0,
  setup_time_score int default 0,
  crowded_gym_score int default 0,
  instructions text,
  default_rest_seconds int,
  contraindications text[] default '{}',
  created_at timestamptz default now()
);

create table if not exists public.exercise_substitutions (
  id uuid primary key default gen_random_uuid(),
  exercise_id uuid not null references public.exercise_library(id) on delete cascade,
  substitute_exercise_id uuid not null references public.exercise_library(id) on delete cascade,
  rank int not null,
  reason text,
  unique (exercise_id, substitute_exercise_id)
);

create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text,
  status text,
  goal text,
  split_type text,
  weekly_targets jsonb default '{}'::jsonb,
  plan_json jsonb default '{}'::jsonb,
  ai_explanation text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.planned_workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid references public.plans(id) on delete cascade,
  day_of_week int,
  name text,
  focus text,
  estimated_minutes int,
  workout_json jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.planned_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  planned_workout_id uuid references public.planned_workouts(id) on delete cascade,
  exercise_id uuid references public.exercise_library(id),
  order_index int,
  target_sets int,
  target_reps_min int,
  target_reps_max int,
  target_rest_seconds int,
  notes text,
  created_at timestamptz default now()
);

create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid references public.plans(id),
  planned_workout_id uuid references public.planned_workouts(id),
  started_at timestamptz,
  completed_at timestamptz,
  status text,
  duration_seconds int,
  cardio_json jsonb default '{}'::jsonb,
  summary jsonb default '{}'::jsonb,
  ai_review jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.performed_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.workout_sessions(id) on delete cascade,
  exercise_id uuid references public.exercise_library(id),
  planned_exercise_id uuid references public.planned_exercises(id),
  set_number int,
  target_reps_min int,
  target_reps_max int,
  actual_weight_lb numeric,
  actual_reps int,
  optional_effort text,
  completed boolean default true,
  notes text,
  created_at timestamptz default now()
);

create table if not exists public.exercise_performance_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exercise_id uuid references public.exercise_library(id),
  last_weight_lb numeric,
  last_reps int,
  best_weight_lb numeric,
  best_reps int,
  best_estimated_1rm numeric,
  stale_count int default 0,
  updated_at timestamptz default now(),
  unique (user_id, exercise_id)
);

create table if not exists public.ai_insights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text,
  title text,
  content text,
  data jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);

create table if not exists public.skipped_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.workout_sessions(id) on delete cascade,
  exercise_id uuid references public.exercise_library(id),
  reason text,
  notes text,
  created_at timestamptz default now()
);

create table if not exists public.body_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  measured_at date,
  weight_lb numeric,
  waist_inches numeric,
  body_fat_estimate numeric,
  notes text,
  created_at timestamptz default now()
);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles', 'user_settings', 'equipment_profiles', 'plans', 'planned_workouts',
    'workout_sessions'
  ]
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', table_name);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', table_name);
  end loop;
end $$;

alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.equipment_profiles enable row level security;
alter table public.exercise_library enable row level security;
alter table public.exercise_substitutions enable row level security;
alter table public.plans enable row level security;
alter table public.planned_workouts enable row level security;
alter table public.planned_exercises enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.performed_sets enable row level security;
alter table public.exercise_performance_snapshots enable row level security;
alter table public.ai_insights enable row level security;
alter table public.skipped_items enable row level security;
alter table public.body_metrics enable row level security;

create policy "profiles own rows" on public.profiles
  for all using (id = auth.uid()) with check (id = auth.uid());

create policy "exercise library globally readable" on public.exercise_library
  for select using (true);

create policy "exercise substitutions globally readable" on public.exercise_substitutions
  for select using (true);

create policy "service can mutate exercise library" on public.exercise_library
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

create policy "service can mutate exercise substitutions" on public.exercise_substitutions
  for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');

create policy "user_settings own rows" on public.user_settings
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "equipment_profiles own rows" on public.equipment_profiles
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "plans own rows" on public.plans
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "planned_workouts own rows" on public.planned_workouts
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "planned_exercises own rows" on public.planned_exercises
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "workout_sessions own rows" on public.workout_sessions
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "performed_sets own rows" on public.performed_sets
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "performance_snapshots own rows" on public.exercise_performance_snapshots
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "ai_insights own rows" on public.ai_insights
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "skipped_items own rows" on public.skipped_items
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "body_metrics own rows" on public.body_metrics
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.ensure_default_profile()
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (
    id, name, birthday, age, sex, height_inches, weight_lb, estimated_body_fat_min,
    estimated_body_fat_max, physique_description, primary_goal, secondary_goals,
    preferences, accountability_tone
  )
  values (
    auth.uid(), 'Austin / AP', '2005-11-29', 20, 'male', 70.5, 168, 14, 19,
    'Athletic/muscular with slightly soft midsection; toned arms; occasional ab outline.',
    'Athletic aesthetic physique: energy/confidence first, then conditioning, strength, mobility, leaner waist, chest, and upper-body shape.',
    '["build abs eventually","keep body and mind strong","weekday upper/lower hybrid rhythm","avoid nutrition bloat in the workout app"]'::jsonb,
    '{"workout_minutes":60,"lifting_minutes":45,"cardio_minutes":15,"gym_mode":"crowded","likes":["machines","cables","efficient workouts","stretch-biased movements"],"dislikes":["barbell back squat","conventional deadlift","awkward movements","supersets"],"cardio_rule":"harder upper days, easier lower days"}'::jsonb,
    'direct_hype_sharp'
  )
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (auth.uid())
  on conflict do nothing;

  insert into public.equipment_profiles (user_id, name, crowded_gym, equipment)
  values (
    auth.uid(),
    'Commercial/university gym',
    true,
    '["barbell","squat rack","bench press","dumbbells","cables","lat pulldown","seated row","pull-up bar","assisted pull-up","Smith machine","leg press","hack squat","leg extension","seated leg curl","lying leg curl","chest-supported row","pec deck","lateral raise machine","shoulder press machine","calf raise machine","treadmill","StairMaster","bike","rowing machine","bands","kettlebells"]'::jsonb
  )
  on conflict do nothing;
end;
$$;
