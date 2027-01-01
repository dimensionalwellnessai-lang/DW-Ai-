import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import express from "express";
import { inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dwLearningPreferenceSync, feedInteractions, users } from "@shared/schema";

const testDb = process.env.DWAI_CYCLE_TEST_DB_URL;
const owner = randomUUID();
const other = randomUUID();
const date = "2026-12-29";

describe.skipIf(!testDb)("daily check-ins and coaching preferences", () => {
  let database: typeof import("../db");
  let server: Server;
  let origin: string;

  beforeAll(async () => {
    const connection = new URL(testDb!);
    if (!["127.0.0.1", "localhost"].includes(connection.hostname) ||
      connection.username !== "dwai_test" || !/^\/dwai_[a-z0-9_]+$/.test(connection.pathname)) {
      throw Error("Disposable loopback database required");
    }
    process.env.DATABASE_URL = testDb!;
    database = await import("../db");

    const { registerExperienceStateRoutes } = await import("../routes/experience-state");
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      req.session = { userId: req.header("x-test-user") } as typeof req.session;
      next();
    });
    registerExperienceStateRoutes(app);

    await database.db.insert(users).values([owner, other].map(id => ({ id, email: id + "@example.test" })));
    await new Promise<void>(resolve => { server = app.listen(0, "127.0.0.1", resolve); });
    origin = "http://127.0.0.1:" + (server.address() as { port: number }).port;
  }, 30_000);

  afterAll(async () => {
    if (server) await new Promise<void>(resolve => server.close(() => resolve()));
    if (!database) return;
    await database.db.delete(feedInteractions).where(inArray(feedInteractions.userId, [owner, other]));
    await database.db.delete(users).where(inArray(users.id, [owner, other]));
    await database.pool.end();
  });

  function request(path: string, user?: string, method = "GET", body?: unknown) {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (user) headers["x-test-user"] = user;
    return fetch(origin + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  it("upserts one private check-in per local day and exports only owned records", async () => {
    const path = "/api/daily-checkins";
    expect((await request(path + "/today?date=" + date)).status).toBe(401);
    expect(await (await request(path + "/today?date=" + date, owner)).json()).toBeNull();
    const input = { date, moodScore: 3, constraintType: "Time", expectedOwner: owner };
    expect((await request(path, other, "POST", input)).status).toBe(409);
    expect((await request(path, owner, "POST", { ...input, date: "2026-02-31" })).status).toBe(400);

    const first = await request(path, owner, "POST", input);
    expect(first.status).toBe(200);
    const original = await first.json();
    const second = await request(path, owner, "POST", { ...input, moodScore: 4 });
    expect(second.status).toBe(200);
    expect(await second.json()).toMatchObject({ id: original.id, moodScore: 4 });
    const today = await request(path + "/today?date=" + date, owner);
    expect(today.headers.get("cache-control")).toContain("no-store");
    expect(await today.json()).toMatchObject({ id: original.id, date, moodScore: 4 });
    expect(await (await request(path + "/today?date=" + date, other)).json()).toBeNull();
    expect(await (await request(path + "/recent?days=1&date=" + date, owner)).json()).toHaveLength(1);
    expect(await (await request(path + "/recent?days=1&date=2026-12-30", owner)).json()).toEqual([]);
    expect(await (await request(path, owner)).json()).toHaveLength(1);
    expect(await (await request(path, other)).json()).toEqual([]);
  });

  it("validates, persists, and isolates coaching tone", async () => {
    const path = "/api/coach-mode";
    expect((await request(path)).status).toBe(401);
    expect((await request(path, owner, "PATCH", { coachingMode: "unknown" })).status).toBe(400);
    expect((await request(path, other, "PATCH", { coachingMode: "direct", expectedOwner: owner })).status).toBe(409);
    const saved = await request(path, owner, "PATCH", { coachingMode: "structured" });
    expect(saved.status).toBe(200);
    expect(await saved.json()).toEqual({ coachingMode: "structured" });
    expect(await (await request(path, owner)).json()).toEqual({ coachingMode: "structured" });
    expect(await (await request(path, other)).json()).toEqual({ coachingMode: "gentle" });
  });

  it("keeps Discovery dismissals durable, idempotent and private to the confirmed account", async () => {
    const path = "/api/feed/interactions";
    const scopedPath = (account: string) => path + "?" + new URLSearchParams({scope: "home-discovery", expectedOwner: account});
    const chosen = {
      contentId: "track-a-shadow", contentTitle: "Track a shadow", contentUrl: "/feed?tab=research&guide=track-a-shadow",
      contentType: "home-discovery", action: "hide", expectedOwner: owner,
    };
    expect((await request(scopedPath(owner))).status).toBe(401);
    expect((await request(scopedPath(owner), other)).status).toBe(409);
    expect((await request(path, other, "POST", chosen)).status).toBe(409);
    expect((await request(path, owner, "POST", { ...chosen, state: "cleared" })).status).toBe(400);
    const receipts = await Promise.all([request(path, owner, "POST", chosen), request(path, owner, "POST", chosen)]);
    for (const receipt of receipts) {
      expect(receipt.status).toBe(200);
      expect(await receipt.json()).toEqual({ ownerId: owner, dismissedId: chosen.contentId });
    }
    const readback = await request(scopedPath(owner), owner);
    expect(readback.headers.get("cache-control")).toContain("no-store");
    expect(await readback.json()).toEqual({ ownerId: owner, dismissedIds: [chosen.contentId] });
    expect(await (await request(scopedPath(other), other)).json()).toEqual({ ownerId: other, dismissedIds: [] });
    const rows = await database.db.select().from(feedInteractions).where(inArray(feedInteractions.userId, [owner, other]));
    expect(rows).toHaveLength(1);
  });

  it("syncs only opted-in learning choices and rejects every stale write after revocation", async () => {
    const path = "/api/learning-preferences/sync";
    const by = (account: string) => path + "?" + new URLSearchParams({ expectedOwner: account });
    const initial = { format: "chat", pace: "one-step", depth: "overview" };
    const enable = { action: "enable", revision: 0, expectedOwner: owner, choices: initial };

    expect((await request(by(owner))).status).toBe(401);
    expect((await request(path, owner)).status).toBe(409);
    expect((await request(by(owner), other)).status).toBe(409);
    expect((await request(path, other, "PUT", enable)).status).toBe(409);
    expect(await (await request(by(owner), owner)).json()).toEqual({ ownerId: owner, revision: 0, choices: null });
    expect((await request(path, owner, "PUT", { ...enable, action: "update" })).status).toBe(409);
    expect((await request(path, owner, "PUT", { ...enable, resetOffers: true })).status).toBe(400);
    expect((await request(path, owner, "PUT", { ...enable, choices: { ...initial, quiet: true } })).status).toBe(400);
    expect((await request(path, owner, "PUT", { ...enable, choices: { ...initial, format: "unknown" } })).status).toBe(400);

    const enabled = await Promise.all([request(path, owner, "PUT", enable), request(path, owner, "PUT", enable)]);
    expect(enabled.map(response => response.status).sort()).toEqual([200, 409]);
    const readback = await request(by(owner), owner);
    expect(readback.headers.get("cache-control")).toContain("no-store");
    expect(await readback.json()).toEqual({ ownerId: owner, revision: 1, choices: initial });
    expect(await (await request(by(other), other)).json()).toEqual({ ownerId: other, revision: 0, choices: null });

    const changes = { action: "update", expectedOwner: owner, revision: 1, choices: { ...initial, depth: "detailed" } };
    const changed = await request(path, owner, "PUT", changes);
    expect(changed.status).toBe(200);
    expect(await changed.json()).toEqual({ ownerId: owner, revision: 2, choices: changes.choices });

    expect(await (await request(path, owner, "PUT", { action: "disable", expectedOwner: owner, revision: 2 })).json())
      .toEqual({ ownerId: owner, revision: 3, choices: null });
    expect((await request(path, owner, "PUT", changes)).status).toBe(409);
    expect((await request(path, owner, "PUT", { ...changes, revision: 3 })).status).toBe(409);
    expect((await request(path, owner, "PUT", enable)).status).toBe(409);
    expect(await (await request(by(owner), owner)).json()).toEqual({ ownerId: owner, revision: 3, choices: null });
    const [row] = await database.db.select().from(dwLearningPreferenceSync).where(inArray(dwLearningPreferenceSync.userId, [owner, other]));
    expect(row).toEqual({ userId: owner, revision: 3, format: null, pace: null, depth: null });

    expect((await request(path, other, "PUT", { ...enable, expectedOwner: other })).status).toBe(200);
    await database.db.delete(users).where(inArray(users.id, [other]));
    expect(await database.db.select().from(dwLearningPreferenceSync).where(inArray(dwLearningPreferenceSync.userId, [other]))).toEqual([]);
  });
});
