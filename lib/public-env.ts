export const publicEnv = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  supabasePublishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
};

export function hasPublicSupabaseEnv() {
  return Boolean(publicEnv.supabaseUrl && publicEnv.supabasePublishableKey);
}
