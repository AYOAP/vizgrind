import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getHistoryItems } from "@/lib/data/live";

export default async function HistoryPage() {
  const history = await getHistoryItems();

  return (
    <AppShell current="/history">
      <div className="space-y-4">
        <section>
          <p className="text-xs font-black uppercase text-primary">History</p>
          <h1 className="mt-1 text-3xl font-black">Recent Work</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            The app calls patterns, not one-off noise. This is where logged sessions become useful.
          </p>
        </section>

        {history.length ? history.map((item) => (
          <Card key={`${item.date}-${item.name}`} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-black uppercase text-muted-foreground">{item.date}</p>
                <h2 className="mt-1 text-lg font-black">{item.name}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{item.result}</p>
              </div>
              <div className="text-right">
                <Badge className={item.tone === "PR" ? "border-primary/30 text-primary" : ""}>{item.tone}</Badge>
                <p className="mt-2 text-sm font-black">{item.volume}</p>
              </div>
            </div>
          </Card>
        )) : (
          <Card className="p-4">
            <h2 className="text-lg font-black">No saved sessions yet</h2>
            <p className="mt-2 text-sm font-semibold leading-6 text-muted-foreground">
              Finish your first lift and this page will show real sessions, volume, and review notes.
            </p>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
