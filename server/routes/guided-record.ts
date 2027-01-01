import { and, eq } from "drizzle-orm";
import { workoutSessions, workoutSessionSteps } from "@shared/schema";
import type { Session } from "@shared/together";
import type { db } from "../db";
import { receiptId } from "./record-once";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Called inside the same owner lock and transaction as the explicit outcome.
// A calendar occurrence keeps its identity across moves, retries and reopens.
export async function recordGuidedWorkout(
  tx: Transaction,
  userId: string,
  session: Session,
  title: string,
  at: Date,
  occurrenceKey?: string,
  completed = true
) {
  if (session.plan.kind !== "workout") return;
  const key = occurrenceKey ?? session.logKey;
  if (!key) throw new Error("Missing workout identity");
  const id = receiptId(occurrenceKey ? "calendar-workout" : "guided-workout", userId, key);
  const owner = and(eq(workoutSessions.userId, userId), eq(workoutSessions.id, id));
  if (!completed) {
    // A corrected report must disappear from completed counts and personal records.
    await tx.delete(workoutSessions).where(owner);
    return;
  }
  const sets = session.workoutSets ?? [];
  // Count only explicitly timed sets. Wall time would include pauses and gaps.
  const durationSeconds = sets.reduce((sum, set) => sum + (set.seconds ?? 0), 0) || null;
  const groups = session.plan.steps
    .map(({ text }, index) => ({
      title: text.split(/[:\n]/)[0].slice(0, 140),
      index,
      sets: sets.filter((set) => set.step === index),
    }))
    .filter((group) => group.sets.length > 0);
  const metadata = {
    guided: true,
    occurrenceKey,
    reviewed: session.marks.filter((mark) => mark === "done").length,
    stepCount: session.plan.steps.length,
    loggedSets: groups.flatMap((group) =>
      group.sets.map((set) => ({ ...set, title: group.title }))
    ),
  };
  const result = await tx
    .insert(workoutSessions)
    .values({
      id,
      userId,
      title,
      status: "completed",
      sessionType: "custom",
      voiceCoachEnabled: false,
      startedAt: at,
      completedAt: at,
      metadata,
      durationSeconds,
    })
    .onConflictDoUpdate({
      target: workoutSessions.id,
      set: { title, metadata, durationSeconds },
      setWhere: eq(workoutSessions.userId, userId),
    })
    .returning({ id: workoutSessions.id });
  if (!result.length) throw new Error("Workout unavailable");
  await tx
    .delete(workoutSessionSteps)
    .where(and(eq(workoutSessionSteps.userId, userId), eq(workoutSessionSteps.sessionId, id)));
  if (groups.length)
    await tx.insert(workoutSessionSteps).values(
      groups.map((group) => {
        const counted = group.sets.filter((s) => s.reps != null);
        return {
          sessionId: id,
          userId,
          stepIndex: group.index,
          title: group.title,
          completed: true,
          stepType: counted.length ? "strength" : "timed",
          setsCompleted: group.sets.length,
          repsPerSet: counted.length ? JSON.stringify(counted.map((s) => s.reps)) : null,
          weightPerSet:
            counted.length && counted.every((s) => s.load != null)
              ? JSON.stringify(
                  counted.map((s) =>
                    s.unit === "lb" ? Math.round(s.load! * 45.359237) / 100 : s.load
                  )
                )
              : null,
          durationSeconds: group.sets.reduce((sum, set) => sum + (set.seconds ?? 0), 0) || null,
        };
      })
    );
}
