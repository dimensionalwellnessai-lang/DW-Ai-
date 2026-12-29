import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import type { Server } from "node:http";
import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { calendarEvents, guidedCalendarReports, users } from "@shared/schema";
import { begin, starter, type RecordState } from "@shared/together";
import { guidedCalendarSource } from "@shared/guided-calendar-outcome";

const url = process.env.DWAI_CYCLE_TEST_DB_URL;
const owner = randomUUID();
const other = randomUUID();
const path = "/api/life-os/together";
let dbModule: typeof import("../db");
let server: Server;
let origin: string;

async function request(user: string, route: string, method = "GET", body?: unknown) {
  return fetch(origin + route, {
    method,
    headers: { "Content-Type": "application/json", "x-test-user": user },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe.skipIf(!url)("guided calendar outcome persistence", () => {
  beforeAll(async () => {
    const connection = new URL(url!);
    if (!["127.0.0.1", "localhost"].includes(connection.hostname) || connection.username !== "dwai_test") {
      throw Error("Disposable loopback database required");
    }
    process.env.DATABASE_URL = url!;
    dbModule = await import("../db");
    const { registerOperatingCycleRoutes } = await import("../routes/operating-cycle");
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      req.session = { userId: req.header("x-test-user") } as typeof req.session;
      next();
    });
    registerOperatingCycleRoutes(app);
    await dbModule.db.insert(users).values([owner, other].map(id => ({ id, email: id + "@example.test" })));
    await new Promise<void>(resolve => { server = app.listen(0, "127.0.0.1", resolve); });
    origin = "http://127.0.0.1:" + (server.address() as { port: number }).port;
  }, 30000);

  afterAll(async () => {
    if (server) await new Promise<void>(resolve => server.close(() => resolve()));
    if (!dbModule) return;
    await dbModule.db.delete(calendarEvents).where(inArray(calendarEvents.userId, [owner, other]));
    await dbModule.db.delete(users).where(inArray(users.id, [owner, other]));
    await dbModule.pool.end();
  });

  it("persists a single report across retries, reschedule and session replacement; another owner cannot read or link it", async () => {
    const { db } = dbModule;
    const start = Date.now() + 60_000;
    const [event] = await db.insert(calendarEvents).values({
      userId: owner,
      title: "Private guided practice",
      startTime: new Date(start).toISOString(),
      endTime: new Date(start + 30 * 60_000).toISOString(),
    }).returning();
    const session = begin({ ...starter("pray"), calendarSource: guidedCalendarSource(event) });
    expect((await request(other, path, "PUT", { revision: 0, session })).status).toBe(409);
    const saved = await request(owner, path, "PUT", { revision: 0, session: {
      ...session, calendarReceipt: { revision: 1, status: "completed", reportedAt: new Date().toISOString() },
    } });
    expect(saved.status).toBe(200);
    const stored = await saved.json() as RecordState;
    expect(stored.session?.calendarReceipt).toBeUndefined();
    expect((await readWeek(owner)).guidedCalendarReports).toHaveLength(0);

    await db.update(calendarEvents).set({
      startTime: new Date(start + 60 * 60_000).toISOString(),
      endTime: new Date(start + 90 * 60_000).toISOString(),
    }).where(eq(calendarEvents.id, event.id));
    const outcome = { revision: stored.revision, status: "continue_later" };
    const reports = await Promise.all([
      request(owner, path + "/calendar-outcome", "POST", outcome),
      request(owner, path + "/calendar-outcome", "POST", outcome),
    ]);
    expect(reports.map(response => response.status)).toEqual([200, 200]);
    const [first, retry] = await Promise.all(reports.map(response => response.json()));
    expect(first).toEqual(retry);
    expect(first.session.calendarReceipt.status).toBe("continue_later");
    expect(first.session.marks).toEqual([]);
    expect((await readWeek(owner)).guidedCalendarReports).toMatchObject([{ eventId: event.id, status: "continue_later" }]);
    expect((await request(other, path + "/calendar-outcome", "POST", outcome)).status).toBe(409);

    const partial = await request(owner, path + "/calendar-outcome", "POST", { revision: first.revision, status: "partial" });
    expect(partial.status).toBe(200);
    const completed = await request(owner, path + "/calendar-outcome", "POST", {
      revision: (await partial.json()).revision, status: "completed",
    });
    expect(completed.status).toBe(200);
    expect((await request(owner, path, "PUT", {
      revision: (await completed.json()).revision, session: begin(starter("ready")),
    })).status).toBe(200);
    expect((await readWeek(owner)).guidedCalendarReports).toMatchObject([{ eventId: event.id, status: "completed" }]);
    expect((await readWeek(other)).guidedCalendarReports).toEqual([]);
    const exportResponse = await request(owner, path + "/export");
    expect(exportResponse.headers.get("cache-control")).toContain("no-store");
    expect((await exportResponse.json()).calendarReports).toMatchObject([{ eventId: event.id, status: "completed" }]);
    expect((await (await request(other, path + "/export")).json()).calendarReports).toEqual([]);

    const rows = await db.select().from(guidedCalendarReports).where(eq(guidedCalendarReports.userId, owner));
    expect(rows).toHaveLength(1);
  });
});

async function readWeek(user: string) {
  const response = await request(user, "/api/operating-cycle?timezone=UTC");
  expect(response.status).toBe(200);
  return (await response.json()).week;
}
