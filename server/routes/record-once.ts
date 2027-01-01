import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { and, eq } from "drizzle-orm";
import { db } from "../db";
import {
  mealLogs,
  workoutSessions,
  mealPlans,
  workoutPlans,
  type InsertMealLog,
  type InsertWorkoutSession,
} from "@shared/schema";

// The primary key is the receipt, so concurrent retries work across server restarts.
export function receiptId(kind: string, owner: string, key: string) {
  return createHash("sha256")
    .update(JSON.stringify([kind, owner, key]))
    .digest("hex");
}
function sameFields(row: Record<string, unknown> | undefined, input: Record<string, unknown>) {
  return (
    row && Object.entries(input).every(([k, v]) => v === undefined || isDeepStrictEqual(row[k], v))
  );
}
export function staleOwner(
  data: { expectedOwner?: unknown; requestId?: unknown } | null | undefined,
  owner: string
) {
  return (
    (data?.expectedOwner !== undefined && data.expectedOwner !== owner) ||
    (data?.requestId !== undefined &&
      (data.expectedOwner !== owner ||
        typeof data.requestId !== "string" ||
        !/^[a-zA-Z0-9_-]{12,128}$/.test(data.requestId)))
  );
}
export async function recordMeal(input: InsertMealLog, key?: string) {
  return db.transaction(async (tx) => {
    if (input.mealPlanId != null) {
      const [plan] = await tx
        .select({ id: mealPlans.id })
        .from(mealPlans)
        .where(and(eq(mealPlans.id, input.mealPlanId), eq(mealPlans.userId, input.userId)))
        .for("key share");
      if (!plan) return null;
    }
    const id = key ? receiptId("meal", input.userId, key) : undefined;
    const [created] = await tx
      .insert(mealLogs)
      .values({ ...input, id })
      .onConflictDoNothing({ target: mealLogs.id })
      .returning();
    if (created || !id) return created;
    const [existing] = await tx
      .select()
      .from(mealLogs)
      .where(and(eq(mealLogs.id, id), eq(mealLogs.userId, input.userId)));
    return sameFields(existing, input) ? existing : null;
  });
}
export async function recordPractice(input: InsertWorkoutSession, key?: string) {
  return db.transaction(async (tx) => {
    if (input.workoutPlanId != null) {
      const [plan] = await tx
        .select({ id: workoutPlans.id })
        .from(workoutPlans)
        .where(and(eq(workoutPlans.id, input.workoutPlanId), eq(workoutPlans.userId, input.userId)))
        .for("key share");
      if (!plan) return null;
    }
    const id = key ? receiptId("practice", input.userId, key) : undefined;
    const [created] = await tx
      .insert(workoutSessions)
      .values({ ...input, id })
      .onConflictDoNothing({ target: workoutSessions.id })
      .returning();
    if (created || !id) return created;
    const [existing] = await tx
      .select()
      .from(workoutSessions)
      .where(and(eq(workoutSessions.id, id), eq(workoutSessions.userId, input.userId)));
    return sameFields(existing, input) ? existing : null;
  });
}
