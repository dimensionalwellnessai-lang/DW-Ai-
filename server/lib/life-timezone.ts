import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "../db";
import { adaptiveTransitionPreferences, dwJourneys, operatingCyclePreferences } from "@shared/schema";
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** A user explicitly choosing their life-system timezone changes the display/
 * review/recurrence zone together. Fixed booked instants are never rewritten.
 * Use the same per-user lock and lock order in every settings write. */
export async function lockLifeSettings(tx: Tx, userId: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
}
export async function synchronizeLifeTimezone(tx: Tx,userId:string,timezone:string) {
  const changed=await tx.update(operatingCyclePreferences).set({timezone,lastReviewedAt:null,lastReview:null,updatedAt:new Date()})
    .where(and(eq(operatingCyclePreferences.userId,userId),ne(operatingCyclePreferences.timezone,timezone))).returning({userId:operatingCyclePreferences.userId});
  if(changed.length){const {stopRecoveryWithin}=await import("./recovery-cycle");await stopRecoveryWithin(tx,userId,Date.now());}
  await tx.update(adaptiveTransitionPreferences).set({timeZone:timezone,updatedAt:new Date()})
    .where(and(eq(adaptiveTransitionPreferences.userId,userId),ne(adaptiveTransitionPreferences.timeZone,timezone)));
  const [journey]=await tx.select().from(dwJourneys).where(eq(dwJourneys.userId,userId)).for("update");
  if(journey && journey.state.timezone!==timezone) {
    const p=journey.state;
    // A stale suggested time cannot be approved after the change. Existing
    // task/calendar times and recorded outcomes remain authoritative.
    await tx.update(dwJourneys).set({state:{...p,timezone,revision:p.revision+1,slot:undefined,date:undefined,problem:undefined}})
      .where(eq(dwJourneys.userId,userId));
  }
}
