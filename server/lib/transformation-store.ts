// A narrow DB adapter. Identity comes from the authenticated session, not
// message text / request body. Compare-and-set keeps retries and tabs safe.
import { pool } from "../db";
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
    return { status: row.status, completedDays: row.completed_days } satisfies JourneyRecord;
  },
  async start(userId) {
    await pool.query("INSERT INTO transformation_journeys (user_id, curriculum_version) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING", [userId, JOURNEY_VERSION]);
  },
  async setStatus(userId, from, to) {
    await pool.query("UPDATE transformation_journeys SET status = $3, updated_at = NOW() WHERE user_id = $1 AND status = $2 AND curriculum_version = $4", [userId, from, to, JOURNEY_VERSION]);
  },
  async complete(userId, day) {
    await pool.query(
      "UPDATE transformation_journeys SET completed_days = $2, status = CASE WHEN $2 = $3 THEN 'completed' ELSE 'active' END, updated_at = NOW() WHERE user_id = $1 AND status = 'active' AND completed_days = $2 - 1 AND curriculum_version = $4",
      [userId, day, JOURNEY_LENGTH, JOURNEY_VERSION],
    );
  },
};
