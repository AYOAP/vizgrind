import { notFound } from "next/navigation";
import { WorkoutRunner } from "@/features/workout/workout-runner";
import { getWorkoutById } from "@/lib/data/default-plan";
import { getUserPerformanceSnapshots } from "@/lib/data/live";

export default async function WorkoutPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const workout = getWorkoutById(sessionId);
  if (!workout) notFound();
  const snapshots = await getUserPerformanceSnapshots();

  return (
    <main className="safe-top mx-auto min-h-screen max-w-md px-4 pb-6">
      <WorkoutRunner workout={workout} sessionId={sessionId} performanceSnapshots={snapshots} />
    </main>
  );
}
