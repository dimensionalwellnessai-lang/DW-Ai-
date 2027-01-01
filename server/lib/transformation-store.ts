// A narrow DB adapter. Identity comes from the authenticated session, not
// message text / request body. Compare-and-set keeps retries and tabs safe.
import { readLifeOs,recordPersonalOutcomeLocked } from "./life-os-store";
import { personalizedJourney } from "@shared/life-os";
import { lockLifeSettings } from "./life-timezone";
import { eq,and } from "drizzle-orm";
import { transformationJourneys } from "@shared/schema";
import { pool,db } from "../db";
import { JOURNEY_VERSION, JOURNEY_LENGTH, type JourneyStatus } from "../../shared/transformation";
import type { JourneyStore, JourneyRecord } from "./transformation-service";

export const transformationStore: JourneyStore = {
  async read(userId) {
    const result = await pool.query<{
      status: JourneyStatus; completed_days: number; curriculum_version: number;
    }>("SELECT status, completed_days, curriculum_version FROM transformation_journeys WHERE user_id = $1", [userId]);
    const row = result.rows[0];
    if (!row) return null;
    if (row.curriculum_version !== JOURNEY_VERSION) throw new Error("Unsupported journey curriculum version");
    const personal=await readLifeOs(userId);
    return {status:row.status,completedDays:personal?Object.values(personal.outcomes).filter(o=>o.status==="completed").length:row.completed_days,
      ...(personal?{view:personalizedJourney(personal,row.status)}:{})} satisfies JourneyRecord;
  },
  async start(userId) {
    await pool.query("INSERT INTO transformation_journeys (user_id, curriculum_version) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING", [userId, JOURNEY_VERSION]);
  },
  async setStatus(userId, from, to) {
    await pool.query("UPDATE transformation_journeys SET status = $3, updated_at = NOW() WHERE user_id = $1 AND status = $2 AND curriculum_version = $4", [userId, from, to, JOURNEY_VERSION]);
  },
  async complete(userId, day) {
    await db.transaction(async tx=>{
      await lockLifeSettings(tx,userId);
      const personal=await readLifeOs(userId,tx);
      if(personal){await recordPersonalOutcomeLocked(tx,userId,day,{status:"completed"});return;}
      await tx.update(transformationJourneys).set({completedDays:day,status:day===JOURNEY_LENGTH?"completed":"active",updatedAt:new Date()})
        .where(and(eq(transformationJourneys.userId,userId),eq(transformationJourneys.status,"active"),eq(transformationJourneys.completedDays,day-1),eq(transformationJourneys.curriculumVersion,JOURNEY_VERSION)));
    });
  },
};
