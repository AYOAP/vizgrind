"use client";

import type { FormEvent, ReactNode } from "react";
import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { primaryProfile } from "@/lib/data/profile";

type SettingsState = {
  name: string;
  weightLb: number;
  workoutMinutes: number;
  profanityEnabled: boolean;
  optionalEffortEnabled: boolean;
  crowdedGym: boolean;
  accountabilityTone: string;
};

const defaultSettings: SettingsState = {
  name: primaryProfile.name,
  weightLb: primaryProfile.weightLb,
  workoutMinutes: primaryProfile.preferences.workoutLengthMinutes,
  profanityEnabled: true,
  optionalEffortEnabled: true,
  crowdedGym: true,
  accountabilityTone: "direct_hype_sharp",
};

export function SettingsPanel() {
  const [settings, setSettings] = useState<SettingsState>(defaultSettings);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const stored = window.localStorage.getItem("vizgrind:settings");
      if (!stored) {
        return;
      }

      try {
        setSettings({ ...defaultSettings, ...JSON.parse(stored) });
      } catch {
        window.localStorage.removeItem("vizgrind:settings");
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("saving");
    setMessage("Saving...");
    window.localStorage.setItem("vizgrind:settings", JSON.stringify(settings));

    try {
      const response = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const payload = (await response.json()) as { persisted?: boolean; message?: string };
      setStatus("saved");
      setMessage(payload.persisted ? "Saved to Supabase." : payload.message ?? "Saved on this device.");
    } catch {
      setStatus("saved");
      setMessage("Saved on this device. Sync will be available after Supabase is connected.");
    }
  }

  return (
    <form className="space-y-3" onSubmit={saveSettings}>
      <Card className="space-y-3 p-4">
        <Field label="Name">
          <input
            className="h-12 w-full rounded-md border border-input bg-white/[0.04] px-3 font-bold outline-none focus:ring-2 focus:ring-ring"
            value={settings.name}
            onChange={(event) => setSettings((current) => ({ ...current, name: event.target.value }))}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Weight">
            <input
              className="h-12 w-full rounded-md border border-input bg-white/[0.04] px-3 font-bold outline-none focus:ring-2 focus:ring-ring"
              type="number"
              inputMode="decimal"
              value={settings.weightLb}
              onChange={(event) => setSettings((current) => ({ ...current, weightLb: Number(event.target.value) }))}
            />
          </Field>
          <Field label="Workout min">
            <input
              className="h-12 w-full rounded-md border border-input bg-white/[0.04] px-3 font-bold outline-none focus:ring-2 focus:ring-ring"
              type="number"
              inputMode="numeric"
              value={settings.workoutMinutes}
              onChange={(event) => setSettings((current) => ({ ...current, workoutMinutes: Number(event.target.value) }))}
            />
          </Field>
        </div>
        <Field label="Tone">
          <select
            className="h-12 w-full rounded-md border border-input bg-[#111821] px-3 font-bold outline-none focus:ring-2 focus:ring-ring"
            value={settings.accountabilityTone}
            onChange={(event) => setSettings((current) => ({ ...current, accountabilityTone: event.target.value }))}
          >
            <option value="direct_hype_sharp">Direct, hype, sharp</option>
            <option value="direct_no_profanity">Direct, no profanity</option>
            <option value="clinical">Clinical and precise</option>
          </select>
        </Field>
      </Card>

      <Toggle
        label="Profanity"
        detail="Occasional sharp language when useful."
        checked={settings.profanityEnabled}
        onChange={(checked) => setSettings((current) => ({ ...current, profanityEnabled: checked }))}
      />
      <Toggle
        label="Effort tags"
        detail="Easy, Solid, Maxed, Pain remain optional."
        checked={settings.optionalEffortEnabled}
        onChange={(checked) => setSettings((current) => ({ ...current, optionalEffortEnabled: checked }))}
      />
      <Toggle
        label="Crowded gym mode"
        detail="Prioritize lower setup time and strong substitutions."
        checked={settings.crowdedGym}
        onChange={(checked) => setSettings((current) => ({ ...current, crowdedGym: checked }))}
      />

      <Button type="submit" size="lg" className="w-full" disabled={status === "saving"}>
        <Save className="h-5 w-5" />
        {status === "saving" ? "Saving..." : "Save Settings"}
      </Button>
      {message ? (
        <p className={status === "error" ? "text-sm font-bold text-[#ffb13d]" : "text-sm font-bold text-primary"}>
          {message}
        </p>
      ) : null}
    </form>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-black uppercase text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function Toggle({
  label,
  detail,
  checked,
  onChange,
}: {
  label: string;
  detail: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Card className="flex items-center justify-between gap-4 p-4">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className="flex flex-1 items-center justify-between gap-4 text-left"
      >
        <span>
          <span className="block font-black">{label}</span>
          <span className="mt-1 block text-sm leading-5 text-muted-foreground">{detail}</span>
        </span>
        <span className={checked ? "h-7 w-12 rounded-full bg-primary p-1" : "h-7 w-12 rounded-full bg-secondary p-1"}>
          <span
            className={
              checked
                ? "block h-5 w-5 translate-x-5 rounded-full bg-primary-foreground transition"
                : "block h-5 w-5 rounded-full bg-muted-foreground transition"
            }
          />
        </span>
      </button>
    </Card>
  );
}
