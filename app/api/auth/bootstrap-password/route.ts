import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { enforceRateLimit, enforceSameOrigin, jsonRequestError, readJsonBody } from "@/lib/security/api";

type BootstrapBody = {
  email?: unknown;
  password?: unknown;
};

function fail(message: string, status = 400) {
  return NextResponse.json({ ok: false, message }, { status });
}

function safeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return timingSafeEqual(leftBuffer, rightBuffer);
}

function isAllowedEmail(email: string) {
  return env.allowedEmails.includes(email.toLowerCase());
}

function isAlreadyRegistered(message: string) {
  return message.toLowerCase().includes("already");
}

export async function POST(request: NextRequest) {
  const originResponse = enforceSameOrigin(request);
  if (originResponse) return originResponse;

  const ipLimit = enforceRateLimit(request, {
    scope: "auth:bootstrap:ip",
    limit: 20,
    windowMs: 15 * 60_000,
  });
  if (ipLimit) return ipLimit;

  if (!env.supabaseUrl || !env.supabaseSecretKey || !env.loginPassword || env.allowedEmails.length === 0) {
    return fail("Password login bootstrap is not configured yet.", 503);
  }

  let body: BootstrapBody;
  try {
    body = await readJsonBody<BootstrapBody>(request, 4_000);
  } catch (error) {
    return jsonRequestError(error);
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const emailLimit = enforceRateLimit(request, {
    scope: "auth:bootstrap:email",
    identity: email || "missing",
    limit: 5,
    windowMs: 15 * 60_000,
  });
  if (emailLimit) return emailLimit;

  if (!email || !password || !isAllowedEmail(email) || !safeEqual(password, env.loginPassword)) {
    return fail("Email or password is not approved for VizGrind.", 401);
  }

  const supabase = createClient(env.supabaseUrl, env.supabaseSecretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const { error: createError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { app: "vizgrind" },
  });

  if (!createError) {
    return NextResponse.json({ ok: true, mode: "created" });
  }

  if (!isAlreadyRegistered(createError.message)) {
    return fail("Could not prepare VizGrind password login.", 500);
  }

  const { data, error: listError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 100 });
  if (listError) {
    return fail("Could not inspect existing VizGrind users.", 500);
  }

  const existingUser = data.users.find((user) => user.email?.toLowerCase() === email);
  if (!existingUser) {
    return fail("Could not find the approved VizGrind user.", 500);
  }

  const { error: updateError } = await supabase.auth.admin.updateUserById(existingUser.id, {
    password,
    email_confirm: true,
    user_metadata: { app: "vizgrind" },
  });

  if (updateError) {
    return fail("Could not refresh VizGrind password login.", 500);
  }

  return NextResponse.json({ ok: true, mode: "updated" });
}
