/** Opt-in integration test; only a disposable local PostgreSQL database may be used.
 * Provision schema first: DATABASE_URL=<local-test-url> npm run db:push -- --force
 * Then DWAI_CYCLE_TEST_DB_URL=<same-url> npm run test:run -- --project server operating-cycle-db
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import type { Server } from "node:http";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import {
  users,
  goals,
  tasks,
  calendarEvents,
  habits,
  habitLogs,
  onboardingProfiles,
} from "@shared/schema";

const url = process.env.DWAI_CYCLE_TEST_DB_URL;
const testUser = randomUUID(),
  otherUser = randomUUID(),
  goalId = randomUUID(),
  otherGoal = randomUUID(),
  habitId = randomUUID();
let server: Server, origin: string;
let database: typeof import("../db");
const headers = (uid?: string) => ({
  "Content-Type": "application/json",
  ...(uid ? { "x-test-user": uid } : {}),
});
function request(path: string, uid?: string, body?: unknown) {
  return fetch(origin + path, {
    method: body ? "POST" : "GET",
    headers: headers(uid),
    body: body ? JSON.stringify(body) : undefined,
  });
}
describe.skipIf(!url)("operating cycle — real local PostgreSQL and HTTP", () => {
  beforeAll(async () => {
    const parsed = new URL(url!);
    if (!["127.0.0.1", "localhost"].includes(parsed.hostname) || parsed.username !== "dwai_test")
      throw new Error("Use a disposable loopback database with user dwai_test.");
    process.env.DATABASE_URL = url!;
    database = await import("../db");
    const { registerOperatingCycleRoutes } = await import("../routes/operating-cycle");
    const app = express();
    app.use(express.json());
    // Simulated authenticated session boundary, only in this isolated test app.
    app.use((req, _res, next) => {
      req.session = { userId: req.header("x-test-user") } as typeof req.session;
      next();
    });
    registerOperatingCycleRoutes(app);
    await database.db.insert(users).values([
      { id: testUser, email: testUser + "@example.test" },
      { id: otherUser, email: otherUser + "@example.test" },
    ]);
    await database.db.insert(goals).values([
      { id: goalId, userId: testUser, title: "Learn a skill" },
      { id: otherGoal, userId: otherUser, title: "Other person's goal" },
    ]);
    await database.db
      .insert(onboardingProfiles)
      .values({ userId: testUser, generatedDirection: "Build a steady practice" });
    await database.db.insert(habits).values({ id: habitId, userId: testUser, title: "Read daily" });
    await database.db.insert(habitLogs).values({ habitId, completedAt: new Date() });
    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", resolve);
    });
    const addr = server.address();
    if (!addr || typeof addr === "string") throw new Error("No test listener");
    origin = `http://127.0.0.1:${addr.port}`;
  }, 30000);
  afterAll(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    if (!database) return;
    const { db, pool } = database;
    for (const id of [testUser, otherUser]) {
      await db.delete(calendarEvents).where(eq(calendarEvents.userId, id));
      await db.delete(tasks).where(eq(tasks.userId, id));
      await db.delete(goals).where(eq(goals.userId, id));
      await db.delete(onboardingProfiles).where(eq(onboardingProfiles.userId, id));
      await db.delete(habitLogs).where(eq(habitLogs.habitId, habitId));
      await db.delete(habits).where(eq(habits.userId, id));
      await db.delete(users).where(eq(users.id, id));
    }
    await pool.end();
  }, 30000);
  it("enforces auth and ownership, schedules atomically, retries safely, and reflects completion", async () => {
    const path = "/api/operating-cycle?timezone=UTC";
    expect((await request(path)).status).toBe(401);
    expect((await request("/api/operating-cycle?timezone=bad", testUser)).status).toBe(400);
    const before = await (await request(path, testUser)).json();
    expect(before.direction).toBe("Build a steady practice");
    expect(before.sources.map((x: { id: string }) => x.id)).toEqual([goalId]);
    expect(before.maintenance[0].loggedToday).toBe(true);
    const start = Date.now() + 3600000;
    const body = {
      kind: "goal",
      id: goalId,
      requestId: randomUUID(),
      title: "Practice exercise",
      instructions: "Record the result",
      start: new Date(start).toISOString(),
      end: new Date(start + 1500000).toISOString(),
      timezone: "UTC",
    };
    const action = "/api/operating-cycle/actions";
    expect((await request(action, otherUser, body)).status).toBe(404);
    const replies = await Promise.all([
      request(action, testUser, body),
      request(action, testUser, body),
    ]);
    expect(replies.map((r) => r.status).sort()).toEqual([200, 201]);
    const result = await replies[0].json();
    const [task] = await database.db.select().from(tasks).where(eq(tasks.id, result.taskId));
    const [event] = await database.db
      .select()
      .from(calendarEvents)
      .where(eq(calendarEvents.id, result.eventId));
    expect(task.goalId).toBe(goalId);
    expect(event.linkedId).toBe(task.id);
    expect(await database.db.select().from(tasks).where(eq(tasks.userId, testUser))).toHaveLength(
      1
    );
    expect((await request(action, testUser, { ...body, requestId: randomUUID() })).status).toBe(
      409
    );
    const active = await (await request(path, testUser)).json();
    expect(active.sources[0].state).toBe("in_progress");
    // Persist the same fields as the existing task completion endpoint.
    await database.db
      .update(tasks)
      .set({ isCompleted: true, status: "done" })
      .where(eq(tasks.id, task.id));
    const done = await (await request(path, testUser)).json();
    expect(done.next.state).toBe("review");
    expect(done.completedTaskCount).toBe(1);
    const other = await (await request(path, otherUser)).json();
    expect(other.sources.map((x: { id: string }) => x.id)).toEqual([otherGoal]);
    expect(other.maintenance).toEqual([]);
    expect(other.completedTaskCount).toBe(0);
  }, 30000);
});
