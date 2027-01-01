import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import { eq } from "drizzle-orm";
import express from "express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { users, wearableData, wearableDevices } from "@shared/schema";

const url = process.env.DWAI_CYCLE_TEST_DB_URL;
const owner = randomUUID();
const other = randomUUID();
const manual = randomUUID();
const connected = randomUUID();
let database: typeof import("../db");
let listener: Server;
let origin: string;

async function request(account: string, path: string, body?: object) {
  return fetch(origin + "/api/wearables/" + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", "x-fixture-owner": account },
    body: body ? JSON.stringify(body) : undefined,
  });
}

describe.skipIf(!url)("Wearable data provenance and account boundaries", () => {
  beforeAll(async () => {
    const target = new URL(url!);
    if (!["localhost", "127.0.0.1"].includes(target.hostname) || target.username !== "dwai_test") {
      throw new Error("Disposable local database required.");
    }
    process.env.DATABASE_URL = url!;
    database = await import("../db");
    const { registerWearablesRoutes } = await import("../routes/wearables");
    await database.db.insert(users).values([
      { id: owner, email: owner + "@example.test" },
      { id: other, email: other + "@example.test" },
    ]);
    await database.db.insert(wearableDevices).values([
      { id: manual, userId: owner, deviceType: "smartwatch" },
      { id: connected, userId: owner, deviceType: "smart-ring", source: "oura",
        accessTokenEnc: "synthetic-encrypted-access", refreshTokenEnc: "synthetic-encrypted-refresh" },
    ]);

    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      req.session = { userId: req.header("x-fixture-owner") } as typeof req.session;
      next();
    });
    registerWearablesRoutes(app);
    await new Promise<void>(resolve => { listener = app.listen(0, "127.0.0.1", resolve); });
    const address = listener.address();
    if (!address || typeof address === "string") throw new Error("No local test address.");
    origin = "http://127.0.0.1:" + address.port;
  });

  afterAll(async () => {
    if (listener) await new Promise<void>(resolve => listener.close(() => resolve()));
    if (database) {
      for (const userId of [owner, other]) {
        await database.db.delete(wearableData).where(eq(wearableData.userId, userId));
        await database.db.delete(wearableDevices).where(eq(wearableDevices.userId, userId));
        await database.db.delete(users).where(eq(users.id, userId));
      }
      await database.pool.end();
    }
  });

  it("lists only device metadata for the signed-in owner", async () => {
    const list = await request(owner, "devices");
    expect(list.headers.get("cache-control")).toBe("private, no-store");
    const devices = await list.json();
    expect(devices).toHaveLength(2);
    expect(devices.find((entry: { id: string }) => entry.id === connected)).not.toHaveProperty("accessTokenEnc");
    expect(devices.find((entry: { id: string }) => entry.id === connected)).not.toHaveProperty("refreshTokenEnc");
    expect(await (await request(other, "devices")).json()).toEqual([]);
  });

  it("records only owner-scoped manual measurements with manual provenance", async () => {
    expect((await request(other, "sync", { deviceId: manual, heartRate: 70 })).status).toBe(404);
    expect((await request(owner, "sync", { deviceId: connected, heartRate: 70 })).status).toBe(404);
    expect((await request(owner, "sync", { deviceId: manual })).status).toBe(400);
    const result = await request(owner, "sync", {
      deviceId: manual, heartRate: 70, source: "oura", metricKind: "hrv", metricValue: 100,
    });
    expect(result.status).toBe(200);
    expect((await result.json()).data).toMatchObject({ deviceId: manual, source: "manual", metricKind: null });
    const history = await (await request(owner, "data?days=7&legacy=true")).json();
    expect(history.data).toHaveLength(1);
    expect(history.data[0]).toMatchObject({ source: "manual", heartRate: 70 });
  });
});
