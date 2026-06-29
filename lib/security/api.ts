import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit, type RateLimitResult } from "@/lib/security/rate-limit";

export type ApiGuardOptions = {
  scope: string;
  limit: number;
  windowMs: number;
};

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function securityHeaders(headers?: HeadersInit) {
  return {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...headers,
  };
}

export function jsonError(message: string, status: number, headers?: HeadersInit) {
  return NextResponse.json({ ok: false, message }, { status, headers: securityHeaders(headers) });
}

export function jsonRequestError(error: unknown) {
  if (error instanceof ApiRequestError) {
    return jsonError(error.message, error.status);
  }

  throw error;
}

function rateLimitHeaders(result: RateLimitResult) {
  return {
    "Retry-After": String(result.retryAfterSeconds),
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
  };
}

export function getClientIp(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (
    forwardedFor ||
    request.headers.get("x-real-ip") ||
    request.headers.get("cf-connecting-ip") ||
    "unknown"
  ).replace(/[^a-zA-Z0-9:._-]/g, "_");
}

export function rateLimitResponse(result: RateLimitResult) {
  return jsonError("Too many attempts. Wait a bit, then try again.", 429, rateLimitHeaders(result));
}

export function enforceRateLimit(request: Request, options: ApiGuardOptions & { identity?: string }) {
  const identity = options.identity ?? getClientIp(request);
  const result = checkRateLimit({
    key: `${options.scope}:${identity}`,
    limit: options.limit,
    windowMs: options.windowMs,
  });

  return result.ok ? null : rateLimitResponse(result);
}

export function enforceSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) {
    return null;
  }

  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) {
    return null;
  }

  try {
    return new URL(origin).host === host ? null : jsonError("Cross-origin requests are not allowed.", 403);
  } catch {
    return jsonError("Invalid request origin.", 403);
  }
}

export async function readJsonBody<T>(request: Request, maxBytes = 32_768): Promise<T> {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > maxBytes) {
    throw new ApiRequestError("Request body is too large.", 413);
  }

  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    throw new ApiRequestError("Request body is too large.", 413);
  }

  if (!text) {
    return {} as T;
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiRequestError("Invalid JSON request.", 400);
  }
}

export function isAllowedEmail(email?: string | null) {
  return Boolean(email && (!env.allowedEmails.length || env.allowedEmails.includes(email.toLowerCase())));
}

export async function guardApiRequest(
  request: Request,
  options: ApiGuardOptions,
): Promise<{ user: User | null; response: null } | { user: null; response: NextResponse }> {
  const originResponse = enforceSameOrigin(request);
  if (originResponse) {
    return { user: null, response: originResponse };
  }

  const ipLimit = enforceRateLimit(request, {
    scope: `${options.scope}:ip`,
    limit: Math.max(options.limit * 3, options.limit + 10),
    windowMs: options.windowMs,
  });
  if (ipLimit) {
    return { user: null, response: ipLimit };
  }

  const supabase = await createClient();
  if (!supabase) {
    return process.env.NODE_ENV === "production"
      ? { user: null, response: jsonError("Private access is not configured.", 503) }
      : { user: null, response: null };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { user: null, response: jsonError("Sign in to use VizGrind.", 401) };
  }

  if (!isAllowedEmail(user.email)) {
    return { user: null, response: jsonError("This account is not approved for VizGrind.", 403) };
  }

  const userLimit = enforceRateLimit(request, {
    ...options,
    identity: user.id,
  });

  return userLimit ? { user: null, response: userLimit } : { user, response: null };
}
