export const env = {
  openaiApiKey: process.env.OPENAI_API_KEY,
  plannerModel: process.env.OPENAI_MODEL_PLANNER ?? "gpt-4.1-mini",
  coachModel: process.env.OPENAI_MODEL_COACH ?? "gpt-4.1-mini",
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  supabasePublishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  supabaseSecretKey: process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY,
  loginPassword: process.env.VIZGRIND_LOGIN_PASSWORD,
  allowedEmails: (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
};

export function hasSupabaseEnv() {
  return Boolean(env.supabaseUrl && env.supabasePublishableKey);
}
