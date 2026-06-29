"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";

function safeNextPath(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/dashboard";
  }

  return value;
}

function redirectToLogin(code: string, description?: string | null) {
  const url = new URL("/login", window.location.origin);
  url.searchParams.set("auth_error", code);

  if (description) {
    url.searchParams.set("auth_error_description", description);
  }

  window.location.replace(url.toString());
}

export default function AuthCallbackPage() {
  const [message, setMessage] = useState("Finishing secure login...");

  useEffect(() => {
    async function finishLogin() {
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const providerError = searchParams.get("error_code") ?? searchParams.get("error") ?? hashParams.get("error_code") ?? hashParams.get("error");
      const providerErrorDescription = searchParams.get("error_description") ?? hashParams.get("error_description");

      if (providerError) {
        redirectToLogin(providerError, providerErrorDescription);
        return;
      }

      const code = searchParams.get("code");
      if (!code) {
        redirectToLogin("missing_code", "The login link did not include an auth code.");
        return;
      }

      setMessage("Setting your VizGrind session...");
      const supabase = createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);

      if (error) {
        redirectToLogin("callback_exchange_failed", error.message);
        return;
      }

      setMessage("Seeding your private profile...");
      await supabase.rpc("ensure_default_profile");

      window.location.replace(safeNextPath(searchParams.get("next")));
    }

    void finishLogin();
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
      <Card className="w-full p-5 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-md bg-primary/[0.12] text-primary">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
        <h1 className="mt-4 text-2xl font-black">VizGrind Login</h1>
        <p className="mt-2 text-sm font-semibold leading-6 text-muted-foreground">{message}</p>
      </Card>
    </main>
  );
}
