import type { Express, RequestHandler } from "express";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { conversations } from "@shared/schema";
import { receiptId } from "./record-once";

const message = z.object({
  role: z.enum(["user", "assistant", "insight"]),
  content: z.string().max(150000),
  insightCategory: z.string().max(100).optional(),
  insightTitle: z.string().max(500).optional(),
  timestamp: z.union([z.number(), z.string()]).optional(),
});
const request = z.object({
  expectedOwner: z.string(),
  conversations: z
    .array(
      z.object({
        id: z.string().min(1).max(200),
        title: z.string().max(500).optional(),
        category: z.string().max(80).optional(),
        messages: z.array(message).min(1).max(2000),
      })
    )
    .min(1)
    .max(100),
});
class Conflict extends Error {}

// A manual save can extend a transcript, never silently overwrite a different branch.
export function registerArchive(app: Express, auth: RequestHandler) {
  app.post("/api/conversations/sync", auth, async (req, res) => {
    const owner = req.session.userId!;
    const data = request.safeParse(req.body);
    if (!data.success)
      return res.status(400).json({ error: "A stable conversation ID and messages are required" });
    if (data.data.expectedOwner !== owner)
      return res.status(409).json({ error: "Account changed" });
    try {
      const rows = await db.transaction(async (tx) => {
        const saved = [];
        const input = data.data.conversations.slice().sort((a, b) => a.id.localeCompare(b.id));
        for (const c of input) {
          const linked = c.id.startsWith("account:");
          const id = linked ? c.id.slice(8) : receiptId("chat", owner, c.id);
          if (!linked) {
            const [created] = await tx
              .insert(conversations)
              .values({
                id,
                userId: owner,
                guestId: "dw:" + c.id,
                title: c.title || "Saved chat",
                category: c.category || "general",
                messages: c.messages,
              })
              .onConflictDoNothing({ target: conversations.id })
              .returning();
            if (created) {
              saved.push(created);
              continue;
            }
          }
          const where = and(eq(conversations.id, id), eq(conversations.userId, owner));
          const [found] = await tx.select().from(conversations).where(where).for("update");
          if (!found || !Array.isArray(found.messages)) throw new Conflict();
          const prior = found.messages;
          if (
            !prior.every(
              (m, i) => m?.role === c.messages[i]?.role && m?.content === c.messages[i]?.content
            )
          )
            throw new Conflict();
          if (prior.length === c.messages.length) continue;
          const [updated] = await tx
            .update(conversations)
            .set({
              messages: [...prior, ...c.messages.slice(prior.length)],
              lastMessageAt: new Date(),
            })
            .where(where)
            .returning();
          saved.push(updated);
        }
        return saved;
      });
      res.json({ imported: rows.length, conversations: rows });
    } catch (e) {
      if (e instanceof Conflict)
        return res
          .status(409)
          .json({
            error: "Transcript changed. Keep the device copy and review the account version.",
          });
      res.status(500).json({ error: "Chat could not be saved" });
    }
  });
}
