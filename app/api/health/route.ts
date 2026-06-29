import { NextResponse } from "next/server";
import { env } from "@/lib/env";

export function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({
      ok: true,
      app: "VizGrind",
      status: "ready",
    });
  }

  return NextResponse.json({
    ok: true,
    app: "VizGrind",
    checks: {
      openaiApiKey: Boolean(env.openaiApiKey),
      plannerModel: Boolean(env.plannerModel),
      coachModel: Boolean(env.coachModel),
      supabaseUrl: Boolean(env.supabaseUrl),
      supabasePublishableKey: Boolean(env.supabasePublishableKey),
      supabaseSecretKey: Boolean(env.supabaseSecretKey),
      loginPasswordBootstrap: Boolean(env.loginPassword),
      allowedEmails: env.allowedEmails.length,
    },
  });
}
