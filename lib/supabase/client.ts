"use client";

import { createBrowserClient } from "@supabase/ssr";
import { publicEnv } from "@/lib/public-env";

export function createClient() {
  if (!publicEnv.supabaseUrl || !publicEnv.supabasePublishableKey) {
    throw new Error("Supabase env vars are missing. Local demo mode does not need a browser client.");
  }

  return createBrowserClient(publicEnv.supabaseUrl, publicEnv.supabasePublishableKey);
}
