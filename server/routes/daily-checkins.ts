import type { Express } from "express";
import { and, desc, eq, gte, lte } from "drizzle-orm";
import { z } from "zod";
import { dailyCheckins } from "@shared/schema";
import { db } from "../db";
import { requireAuth } from "./_shared";

const queryDate = z.string().date().optional();
const checkinInput = z.object({
  date: z.string().date(),
  moodScore: z.number().int().min(1).max(5),
  constraintType: z.string().trim().min(1).max(80),
  constraintNote: z.string().trim().max(500).nullable().optional(),
  expectedOwner: z.string().min(1).optional(),
});
const recentQuery = z.object({
  date: queryDate,
  days: z.coerce.number().int().min(1).max(90).default(14),
});
const checkinFields = {
  id: dailyCheckins.id,
  date: dailyCheckins.date,
  moodScore: dailyCheckins.moodScore,
  constraintType: dailyCheckins.constraintType,
  constraintNote: dailyCheckins.constraintNote,
  createdAt: dailyCheckins.createdAt,
};
const utcDay = () => new Date().toISOString().slice(0, 10);

export function registerDailyCheckinRoutes(app: Express) {
  app.get("/api/daily-checkins/today", requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const parsed = queryDate.safeParse(req.query.date);
    if (!parsed.success) return res.status(400).json({ error: "Invalid check-in date." });

    try {
      const [checkin] = await db.select(checkinFields).from(dailyCheckins).where(and(
        eq(dailyCheckins.userId, req.session.userId!),
        eq(dailyCheckins.date, parsed.data ?? utcDay()),
      ));
      res.json(checkin ?? null);
    } catch {
      res.status(503).json({ error: "Daily check-in unavailable." });
    }
  });

  app.get("/api/daily-checkins/recent", requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const parsed = recentQuery.safeParse(req.query);
    if (!parsed.success) return res.status(400).json({ error: "Invalid check-in date range." });

    const lastDay = parsed.data.date ?? utcDay();
    const firstDay = new Date(lastDay + "T00:00:00.000Z");
    firstDay.setUTCDate(firstDay.getUTCDate() - parsed.data.days + 1);
    try {
      const checkins = await db.select(checkinFields).from(dailyCheckins).where(and(
        eq(dailyCheckins.userId, req.session.userId!),
        gte(dailyCheckins.date, firstDay.toISOString().slice(0, 10)),
        lte(dailyCheckins.date, lastDay),
      )).orderBy(desc(dailyCheckins.date));
      res.json(checkins);
    } catch {
      res.status(503).json({ error: "Recent check-ins unavailable." });
    }
  });

  app.get("/api/daily-checkins", requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    try {
      const checkins = await db.select(checkinFields).from(dailyCheckins)
        .where(eq(dailyCheckins.userId, req.session.userId!)).orderBy(desc(dailyCheckins.date));
      res.json(checkins);
    } catch {
      res.status(503).json({ error: "Daily check-in export unavailable." });
    }
  });

  app.post("/api/daily-checkins", requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const parsed = checkinInput.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Enter a valid daily check-in." });

    const userId = req.session.userId!;
    const { date, expectedOwner, ...input } = parsed.data;
    if (expectedOwner && expectedOwner !== userId) return res.status(409).json({ error: "Your account changed before saving." });

    const values = { ...input, constraintNote: input.constraintNote || null };
    try {
      const [checkin] = await db.insert(dailyCheckins).values({ date, ...values, userId })
        .onConflictDoUpdate({ target: [dailyCheckins.userId, dailyCheckins.date], set: values })
        .returning(checkinFields);
      res.json(checkin);
    } catch {
      res.status(503).json({ error: "Daily check-in could not be saved." });
    }
  });
}
