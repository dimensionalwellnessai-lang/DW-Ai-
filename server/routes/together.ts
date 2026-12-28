import type { Express } from "express";
import { eq, sql } from "drizzle-orm";
import { togetherSessions } from "@shared/schema";
import { recordSchema } from "@shared/together";
import { db } from "../db";
import { requireAuth } from "./_shared";
export function registerTogether(app: Express) {
  const path = "/api/life-os/together";
  app.get(path, requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    try {
      const [row] = await db
        .select({ revision: togetherSessions.revision, session: togetherSessions.session })
        .from(togetherSessions)
        .where(eq(togetherSessions.userId, req.session.userId!));
      res.json(row ?? { revision: 0, session: null });
    } catch {
      res.status(503).json({ error: "Session unavailable." });
    }
  });
  app.put(path, requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const parsed = recordSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid session." });
    const userId = req.session.userId!,
      { revision, session } = parsed.data;
    try {
      const ok = await db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
        const [prior] = await tx
          .select()
          .from(togetherSessions)
          .where(eq(togetherSessions.userId, userId));
        if ((prior?.revision ?? 0) !== revision) return false;
        const next = { revision: revision + 1, session, updatedAt: new Date() };
        await tx
          .insert(togetherSessions)
          .values({ userId, ...next })
          .onConflictDoUpdate({ target: togetherSessions.userId, set: next });
        return true;
      });
      if (!ok) return res.status(409).json({ error: "Session changed. Reload before continuing." });
      res.json({ revision: revision + 1, session });
    } catch {
      res.status(503).json({ error: "Session save unconfirmed." });
    }
  });
}
