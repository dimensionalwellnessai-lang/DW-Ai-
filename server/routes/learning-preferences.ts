import type { Express } from "express";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { z } from "zod";
import {
  isLearningDepth, isLearningFormat, isLearningPace, learningPreferenceSyncPath, type LearningChoices, type LearningPreferenceSync,
} from "@shared/learning-preferences";
import { dwLearningPreferenceSync } from "@shared/schema";
import { db } from "../db";
import { requireAuth } from "./_shared";

const choicesSchema = z.object({
  format: z.custom<LearningChoices["format"]>(isLearningFormat),
  pace: z.custom<LearningChoices["pace"]>(isLearningPace),
  depth: z.custom<LearningChoices["depth"]>(isLearningDepth),
}).strict();
const expected = {
  expectedOwner: z.string().min(1).max(128),
  revision: z.number().int().min(0).max(2_147_483_646),
};
const commandSchema = z.discriminatedUnion("action", [
  z.object({ ...expected, action: z.literal("enable"), choices: choicesSchema }).strict(),
  z.object({ ...expected, action: z.literal("update"), choices: choicesSchema }).strict(),
  z.object({ ...expected, action: z.literal("disable") }).strict(),
]);

function receipt(ownerId: string, row?: typeof dwLearningPreferenceSync.$inferSelect): LearningPreferenceSync {
  return {
    ownerId,
    revision: row?.revision ?? 0,
    choices: row?.format && row.pace && row.depth ? { format: row.format, pace: row.pace, depth: row.depth } : null,
  };
}

export function registerLearningPreferencesRoutes(app: Express) {
  app.get(learningPreferenceSyncPath, requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const ownerId = req.session.userId!;
    if (req.query.expectedOwner !== ownerId) return res.status(409).json({ error: "The signed-in account changed." });
    try {
      const [row] = await db.select().from(dwLearningPreferenceSync).where(eq(dwLearningPreferenceSync.userId, ownerId));
      return res.json(receipt(ownerId, row));
    } catch {
      return res.status(503).json({ error: "Couldn’t check learning preference sync." });
    }
  });

  app.put(learningPreferenceSyncPath, requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const parsed = commandSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Only format, pace and depth can sync." });
    const ownerId = req.session.userId!;
    const { action, expectedOwner, revision } = parsed.data;
    if (expectedOwner !== ownerId) return res.status(409).json({ error: "The signed-in account changed." });
    const values = { ...(action === "disable" ? { format: null, pace: null, depth: null } : parsed.data.choices), revision: revision + 1 };
    try {
      const [row] = action === "enable" && revision === 0
        ? await db.insert(dwLearningPreferenceSync).values({ userId: ownerId, ...values }).onConflictDoNothing().returning()
        : await db.update(dwLearningPreferenceSync).set(values).where(and(
          eq(dwLearningPreferenceSync.userId, ownerId), eq(dwLearningPreferenceSync.revision, revision),
          action === "enable" ? isNull(dwLearningPreferenceSync.format) : isNotNull(dwLearningPreferenceSync.format),
        )).returning();
      if (!row) return res.status(409).json({ error: "Learning preference sync changed. Check the current settings and try again." });
      return res.json(receipt(ownerId, row));
    } catch {
      return res.status(503).json({ error: "Couldn’t save learning preference sync." });
    }
  });
}
