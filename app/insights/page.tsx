import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getInsightItems } from "@/lib/data/live";

export default async function InsightsPage() {
  const insights = await getInsightItems();

  return (
    <AppShell current="/insights">
      <div className="space-y-4">
        <section>
          <p className="text-xs font-black uppercase text-primary">Coach</p>
          <h1 className="mt-1 text-3xl font-black">Sharp Signals</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Data-backed, short, and useful. No fake champion talk.
          </p>
        </section>

        {insights.length ? insights.map((insight) => (
          <Card key={insight.title} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg font-black leading-tight">{insight.title}</h2>
              <Badge className="border-primary/25 text-primary">{insight.type}</Badge>
            </div>
            <p className="mt-3 text-sm font-semibold leading-6 text-muted-foreground">{insight.body}</p>
          </Card>
        )) : (
          <Card className="p-4">
            <h2 className="text-lg font-black">No real insights yet</h2>
            <p className="mt-2 text-sm font-semibold leading-6 text-muted-foreground">
              VizGrind will save coach signals after completed workouts. Empty is correct until you log real training.
            </p>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
