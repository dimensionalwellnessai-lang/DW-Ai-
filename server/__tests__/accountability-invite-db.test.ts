import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import express from "express";
import { inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { accountabilityPartners, users } from "@shared/schema";

const testDb = process.env.DWAI_CYCLE_TEST_DB_URL;
const requester = randomUUID();
const invited = randomUUID();
const other = randomUUID();
const invitedEmail = invited + "@example.test";

describe.skipIf(!testDb)("accountability partner invite ownership", () => {
  let database: typeof import("../db");
  let service: typeof import("../accountability");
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
    service = await import("../accountability");
    const { registerAccountabilityRoutes } = await import("../routes/accountability-routes");
    const app = express();
    app.use((req, _res, next) => {
      req.session = { userId: req.header("x-test-user") } as typeof req.session;
      next();
    });
    registerAccountabilityRoutes(app);

    await database.db.insert(users).values([requester, invited, other].map(id => ({
      id,
      email: id + "@example.test",
    })));
    await new Promise<void>(resolve => { server = app.listen(0, "127.0.0.1", resolve); });
    origin = "http://127.0.0.1:" + (server.address() as { port: number }).port;
  }, 30_000);

  afterAll(async () => {
    if (server) await new Promise<void>(resolve => server.close(() => resolve()));
    if (!database) return;
    await database.db.delete(accountabilityPartners).where(inArray(accountabilityPartners.requesterId, [requester, invited, other]));
    await database.db.delete(users).where(inArray(users.id, [requester, invited, other]));
    await database.pool.end();
  });

  function request(action: string, token: string, user?: string) {
    return fetch(`${origin}/api/accountability/partner/${action}/${token}`, {
      method: action === "invite" ? "GET" : "POST",
      headers: user ? { "x-test-user": user } : undefined,
    });
  }

  it("opens and updates an invite only for the signed-in recipient", async () => {
    const { inviteToken: token } = await service.invitePartner(requester, invitedEmail.toUpperCase());
    expect(token).toBeTruthy();
    expect((await request("invite", token!)).status).toBe(401);
    expect((await request("invite", token!, other)).status).toBe(404);
    expect((await request("invite", token!, requester)).status).toBe(404);
    expect((await request("accept", token!, other)).status).toBe(400);
    expect((await request("decline", token!, other)).status).toBe(400);

    const lookup = await request("invite", token!, invited);
    expect(lookup.status).toBe(200);
    expect(lookup.headers.get("cache-control")).toContain("no-store");
    expect(await lookup.json()).toMatchObject({ invitedEmail });
    expect((await request("decline", token!, invited)).status).toBe(200);
    expect((await request("invite", token!, invited)).status).toBe(404);

    const { inviteToken: replacementToken } = await service.invitePartner(requester, invitedEmail);
    expect((await request("accept", replacementToken!, invited)).status).toBe(200);
    expect((await request("invite", replacementToken!, invited)).status).toBe(404);
  });
});
