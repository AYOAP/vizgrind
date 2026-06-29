"use client";

import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import Link from "next/link";
import { KeyRound, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { hasPublicSupabaseEnv } from "@/lib/public-env";

const defaultEmail = "";

type AuthErrorState = {
  code: string;
  message: string;
};

function authErrorMessage(code: string, description?: string | null) {
  if (code === "otp_expired") {
    return "That email link is expired or already used. Sign in with your private VizGrind password instead.";
  }

  if (code === "missing_code") {
    return "That login link was incomplete. Sign in with your private VizGrind password instead.";
  }

  if (code === "callback_exchange_failed") {
    return description ?? "Supabase could not finish the email login exchange. Sign in with your private VizGrind password instead.";
  }

  if (code === "access_denied") {
    return description ?? "Supabase denied this email link. Sign in with your private VizGrind password instead.";
  }

  return description ?? "Login did not complete. Sign in with your private VizGrind password instead.";
}

function readAuthErrorFromUrl(): AuthErrorState | null {
  if (typeof window === "undefined") {
    return null;
  }

  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const searchParams = new URLSearchParams(window.location.search);
  const code = hashParams.get("error_code") ?? searchParams.get("auth_error") ?? hashParams.get("error");
  const description = hashParams.get("error_description") ?? searchParams.get("auth_error_description");

  return code ? { code, message: authErrorMessage(code, description) } : null;
}

export function LoginForm() {
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "signing-in" | "error">("idle");
  const [message, setMessage] = useState("");
  const canUseSupabase = hasPublicSupabaseEnv();
  const isProduction = process.env.NODE_ENV === "production";
  const canUseLocalMode = !canUseSupabase && !isProduction;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const authError = readAuthErrorFromUrl();
      if (!authError) {
        return;
      }

      setStatus("error");
      setMessage(authError.message);
      window.history.replaceState(null, "", window.location.pathname);
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  async function ensureProfileAndRedirect() {
    const supabase = createClient();
    await supabase.rpc("ensure_default_profile");
    window.location.replace("/dashboard");
  }

  async function bootstrapPasswordLogin() {
    const response = await fetch("/api/auth/bootstrap-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const data = (await response.json().catch(() => null)) as { message?: string } | null;
    if (!response.ok) {
      throw new Error(data?.message ?? "Password login is not configured yet.");
    }
  }

  async function signInWithPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canUseSupabase) {
      setStatus("error");
      setMessage(
        isProduction
          ? "Production env vars are not installed in Vercel yet. Add them there, redeploy, then sign in with your private password."
          : "Supabase keys are not installed yet. Use local mode until env vars are plugged in.",
      );
      return;
    }

    if (!password) {
      setStatus("error");
      setMessage("Enter the VizGrind password.");
      return;
    }

    setStatus("signing-in");
    setMessage("");

    const supabase = createClient();
    let result = await supabase.auth.signInWithPassword({ email, password });

    if (result.error) {
      try {
        await bootstrapPasswordLogin();
        result = await supabase.auth.signInWithPassword({ email, password });
      } catch (error) {
        setStatus("error");
        setMessage(error instanceof Error ? error.message : "Password login failed.");
        return;
      }
    }

    if (result.error) {
      setStatus("error");
      setMessage(result.error.message);
      return;
    }

    setMessage("Opening VizGrind...");
    await ensureProfileAndRedirect();
  }

  return (
    <Card className="p-4">
      <h2 className="text-xl font-black">Private access</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        {canUseSupabase
          ? "Sign in with your allowlisted email and private VizGrind password. No Supabase email setup needed."
          : isProduction
            ? "Production setup is waiting on Vercel env vars. Add them in Vercel, then redeploy to enable private access."
            : "Local mode is active because Supabase keys are not installed yet. The full workout flow still works for testing."}
      </p>

      <form className="mt-4 space-y-3" onSubmit={signInWithPassword}>
        <label className="block">
          <span className="sr-only">Email</span>
          <input
            className="h-12 w-full rounded-md border border-input bg-white/[0.04] px-3 text-sm font-semibold outline-none focus:ring-2 focus:ring-ring"
            placeholder="Austin's email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <label className="block">
          <span className="sr-only">Password</span>
          <input
            className="h-12 w-full rounded-md border border-input bg-white/[0.04] px-3 text-sm font-semibold outline-none focus:ring-2 focus:ring-ring"
            placeholder="VizGrind password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        <Button className="w-full" size="lg" type="submit" disabled={status === "signing-in"}>
          <KeyRound className="h-5 w-5" />
          {status === "signing-in" ? "Signing In..." : "Sign In"}
        </Button>
      </form>

      {message ? (
        <p className={status === "error" ? "mt-3 text-sm font-bold text-[#ffb13d]" : "mt-3 text-sm font-bold text-primary"}>
          {message}
        </p>
      ) : null}

      {canUseLocalMode ? (
        <Link href="/dashboard" className="mt-3 block">
          <Button variant="secondary" size="lg" className="w-full">
            <Play className="h-5 w-5 fill-current" />
            Continue in Local Mode
          </Button>
        </Link>
      ) : null}
    </Card>
  );
}
