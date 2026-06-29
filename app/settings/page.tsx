import { AppShell, Motto } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { primaryProfile } from "@/lib/data/profile";
import { SettingsPanel } from "@/features/settings/settings-panel";

export default function SettingsPage() {
  return (
    <AppShell current="/settings">
      <div className="space-y-4">
        <section>
          <p className="text-xs font-black uppercase text-primary">Settings</p>
          <h1 className="mt-1 text-3xl font-black">Profile + Tone</h1>
          <div className="mt-2">
            <Motto />
          </div>
        </section>

        <Card className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-black">{primaryProfile.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {primaryProfile.age} · {primaryProfile.heightInches}&quot; · ~{primaryProfile.weightLb} lb
              </p>
            </div>
            <Badge>Private MVP</Badge>
          </div>
          <p className="mt-4 text-sm font-semibold leading-6 text-muted-foreground">{primaryProfile.primaryGoal}</p>
        </Card>

        <SettingsPanel />
        <Setting label="Streaks" value="Off" />
        <Setting label="Nutrition" value="Off for MVP" />
        <Setting label="Default cardio" value="15 min after lifting" />
      </div>
    </AppShell>
  );
}

function Setting({ label, value }: { label: string; value: string }) {
  return (
    <Card className="flex items-center justify-between gap-4 p-4">
      <span className="font-black">{label}</span>
      <span className="text-sm font-bold text-primary">{value}</span>
    </Card>
  );
}
