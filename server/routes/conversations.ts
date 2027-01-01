import { registerArchive } from "./account-archive";
import { registerOwnedSync } from "./owned-sync";
import type { Express } from "express";
import { and } from "drizzle-orm";
import { z } from "zod";

import { storage } from "../storage";
import { insertInteractionEventSchema, conversationUpdateSchema } from "@shared/schema";

import { requireAuth, zodError } from "./_shared";

const syncSessionCreateSchema = z.object({
  conversationId: z.string().nullish(),
  totalItems: z.number().int().nonnegative().optional(),
  sourceType: z.string().max(64).optional(),
});

const syncSessionUpdateSchema = z.object({
  status: z.string().max(64).optional(),
  totalItems: z.number().int().nonnegative().optional(),
  processedItems: z.number().int().nonnegative().optional(),
  conversationId: z.string().nullish(),
  sourceType: z.string().max(64).optional(),
}).passthrough();

const syncItemBaseSchema = z.object({
  sessionId: z.string().min(1),
}).passthrough();
const syncItemCreateSchema = z.union([
  syncItemBaseSchema,
  z.array(syncItemBaseSchema).max(500),
]);
const syncItemUpdateSchema = z.object({
  userDecision: z.string().max(64).optional(),
  status: z.string().max(64).optional(),
}).passthrough();

const interactionEventBodySchema = insertInteractionEventSchema.omit({ userId: true } as any);
export function registerConversationsRoutes(app: Express): void {
  app.get("/api/conversations", requireAuth, async (req, res) => {
    try {
      const conversations = await storage.getConversations(req.session.userId!);
      res.json(conversations);
    } catch (error) {
      console.error("Get conversations error:", error);
      res.status(500).json({ error: "Failed to get conversations" });
    }
  });

  app.post("/api/conversations", requireAuth, async (req, res) => {
    try {
      const { title, category, messages } = req.body;
      const conversation = await storage.createConversation({
        userId: req.session.userId!,
        title: title || "New Chat",
        category: category || "general",
        messages: messages || [],
      });
      res.json(conversation);
    } catch (error) {
      console.error("Create conversation error:", error);
      res.status(500).json({ error: "Failed to create conversation" });
    }
  });

  registerArchive(app, requireAuth);

  app.get("/api/conversations/:id", requireAuth, async (req, res) => {
    try {
      const conversation = await storage.getConversation(req.params.id);
      if (!conversation || conversation.userId !== req.session.userId) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      res.json(conversation);
    } catch (error) {
      console.error("Get conversation error:", error);
      res.status(500).json({ error: "Failed to get conversation" });
    }
  });

  app.patch("/api/conversations/:id", requireAuth, async (req, res) => {
    try {
      const conversation = await storage.getConversation(req.params.id);
      if (!conversation || conversation.userId !== req.session.userId) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      const parsed = conversationUpdateSchema.safeParse(req.body);
      if(!parsed.success)return res.status(400).json({error:"Invalid conversation"});
      const updated = await storage.updateConversation(req.params.id, {
        ...parsed.data,
        lastMessageAt: new Date(),
      });
      res.json(updated);
    } catch (error) {
      console.error("Update conversation error:", error);
      res.status(500).json({ error: "Failed to update conversation" });
    }
  });

  app.delete("/api/conversations/:id", requireAuth, async (req, res) => {
    try {
      const conversation = await storage.getConversation(req.params.id);
      if (!conversation || conversation.userId !== req.session.userId) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      await storage.deleteConversation(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete conversation error:", error);
      res.status(500).json({ error: "Failed to delete conversation" });
    }
  });

  registerOwnedSync(app, requireAuth);

  app.post("/api/interactions", requireAuth, async (req, res) => {
    const parsed = interactionEventBodySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json(zodError(parsed.error));
    try {
      const event = await storage.createInteractionEvent({
        ...(parsed.data as any),
        userId: req.session.userId!,
      });
      res.json(event);
    } catch (error) {
      console.error("Create interaction event error:", error);
      res.status(500).json({ error: "Failed to create interaction event" });
    }
  });

  app.get("/api/patterns", requireAuth, async (req, res) => {
    try {
      const dimension = req.query.dimension as string | undefined;
      const patterns = await storage.getPatternSnapshots(req.session.userId!, dimension);
      res.json(patterns);
    } catch (error) {
      console.error("Get patterns error:", error);
      res.status(500).json({ error: "Failed to get patterns" });
    }
  });

  // AI engine health status — shows which providers are active/circuit-open
}
