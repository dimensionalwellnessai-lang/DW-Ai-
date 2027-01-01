import type { Express } from "express";
import { or } from "drizzle-orm";
import { z } from "zod";
import { storage } from "../storage";

import { requireAuth } from "./_shared";

import { insertPillarCheckinSchema, insertUserValuesRulesSchema, insertWellnessPreferencesSchema } from "@shared/schema";
import { isValidPillarId } from "@shared/lifeSystemTaxonomy";

const pillarCheckinStatusEnum = z.enum(["Powered", "Stable", "Building", "Needs Attention"]);
export function registerDimensionsConfigRoutes(app: Express): void {

  app.patch("/api/dimension-systems/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.session.userId!;
      const system = await storage.updateDimensionSystem(id, userId, req.body);
      if (!system) {
        return res.status(404).json({ error: "System not found" });
      }
      res.json(system);
    } catch (error) {
      console.error("Update system error:", error);
      res.status(500).json({ error: "Failed to update system" });
    }
  });

  app.patch("/api/wellness-preferences/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.session.userId!;
      const parsed = insertWellnessPreferencesSchema
        .omit({ userId: true })
        .partial()
        .safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.errors });
      }
      const preferences = await storage.updateWellnessPreferences(id, userId, parsed.data);
      if (!preferences) {
        return res.status(404).json({ error: "Preferences not found" });
      }
      res.json(preferences);
    } catch (error) {
      console.error("Update wellness preferences error:", error);
      res.status(500).json({ error: "Failed to update preferences" });
    }
  });

  app.patch("/api/cosmic/consent", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const { useAstrologyInGuidance, useNumerologyInGuidance } = req.body as {
        useAstrologyInGuidance?: boolean;
        useNumerologyInGuidance?: boolean;
      };
      const update: Record<string, boolean> = {};
      if (typeof useAstrologyInGuidance === "boolean") update.useAstrologyInGuidance = useAstrologyInGuidance;
      if (typeof useNumerologyInGuidance === "boolean") update.useNumerologyInGuidance = useNumerologyInGuidance;

      if (Object.keys(update).length === 0) {
        return res.status(400).json({ error: "At least one of useAstrologyInGuidance or useNumerologyInGuidance must be provided" });
      }

      let prefs = await storage.getWellnessPreferences(userId);
      if (prefs) {
        await storage.updateWellnessPreferences(prefs.id, userId, update);
      } else {
        prefs = await storage.createWellnessPreferences({ userId, ...update });
      }

      const updated = await storage.getWellnessPreferences(userId);
      res.json({
        useAstrologyInGuidance: updated?.useAstrologyInGuidance ?? false,
        useNumerologyInGuidance: updated?.useNumerologyInGuidance ?? false,
      });
    } catch (error) {
      console.error("Update cosmic consent error:", error);
      res.status(500).json({ error: "Failed to update cosmic consent" });
    }
  });

  app.patch("/api/user-values-rules/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.session.userId!;
      const data = insertUserValuesRulesSchema.omit({ userId: true }).partial().parse(req.body);
      const record = await storage.updateUserValuesRules(id, userId, data);
      if (!record) {
        return res.status(404).json({ error: "Values & rules not found" });
      }
      res.json(record);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      console.error("Update user values rules error:", error);
      res.status(500).json({ error: "Failed to update values & rules" });
    }
  });

  app.patch("/api/feature-settings/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.session.userId!;
      const settings = await storage.updateFeatureSettings(id, userId, req.body);
      if (!settings) {
        return res.status(404).json({ error: "Feature settings not found" });
      }
      res.json(settings);
    } catch (error) {
      console.error("Update feature settings error:", error);
      res.status(500).json({ error: "Failed to update feature settings" });
    }
  });

  // Pillar Check-ins
  app.get("/api/pillar-checkins", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const pillarId = req.query.pillarId as string | undefined;
      const checkins = await storage.getPillarCheckins(userId, pillarId);
      res.json(checkins);
    } catch (error) {
      console.error("Get pillar checkins error:", error);
      res.status(500).json({ error: "Failed to get pillar check-ins" });
    }
  });

  // Latest check-in per pillarId (single grouped query). Used by Life Blueprint
  // to render an unobtrusive "Last check-in: X ago — <status>" line per pillar.
  app.get("/api/pillar-checkins/latest", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const latest = await storage.getLatestPillarCheckinsMap(userId);
      res.json(latest);
    } catch (error) {
      console.error("Get latest pillar checkins error:", error);
      res.status(500).json({ error: "Failed to get latest pillar check-ins" });
    }
  });

  app.post("/api/pillar-checkins", requireAuth, async (req, res) => {
    try {
      // Constrain to canonical pillar ids and the four allowed statuses so
      // malformed writes can't surface arbitrary labels in progress surfaces.
      const data = insertPillarCheckinSchema
        .extend({ status: pillarCheckinStatusEnum })
        .refine((d) => isValidPillarId(d.pillarId), { message: "Unknown pillarId", path: ["pillarId"] })
        .parse({
          ...req.body,
          userId: req.session.userId!,
        });
      const checkin = await storage.createPillarCheckin(data);
      res.status(201).json(checkin);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      console.error("Create pillar checkin error:", error);
      res.status(500).json({ error: "Failed to save pillar check-in" });
    }
  });

}
