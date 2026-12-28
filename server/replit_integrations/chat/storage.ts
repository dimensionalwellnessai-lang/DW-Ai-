import { db } from "../../db";
import { conversations, type Conversation } from "@shared/schema";
import { and, eq, desc, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { z } from "zod";

const messageSchema = z.object({
  id: z.string().optional(),
  role: z.enum(["user", "assistant", "system"]),
  content: z.string(),
  timestamp: z.number().optional(),
});
type ChatMessage = z.infer<typeof messageSchema>;

export interface IChatStorage {
  getConversation(userId: string, id: string): Promise<Conversation | undefined>;
  getAllConversations(userId: string): Promise<Conversation[]>;
  createConversation(userId: string, title: string): Promise<Conversation>;
  deleteConversation(userId: string, id: string): Promise<void>;
  getMessagesByConversation(userId: string, conversationId: string): Promise<ChatMessage[]>;
  createMessage(userId: string, conversationId: string, role: ChatMessage["role"], content: string): Promise<ChatMessage>;
}

async function getConversation(userId: string, id: string) {
  const [row] = await db.select().from(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.userId, userId)));
  return row;
}

export const chatStorage: IChatStorage = {
  getConversation,
  async getAllConversations(userId) {
    return db.select().from(conversations).where(eq(conversations.userId, userId)).orderBy(desc(conversations.createdAt));
  },
  async createConversation(userId, title) {
    const [row] = await db.insert(conversations).values({ userId, title, messages: [] }).returning();
    return row;
  },
  async deleteConversation(userId, id) {
    await db.delete(conversations).where(and(eq(conversations.id, id),eq(conversations.userId,userId)));
  },
  async getMessagesByConversation(userId, id) {
    const row = await getConversation(userId,id);
    if (!row) throw new Error("Conversation not found");
    return (Array.isArray(row.messages) ? row.messages : []).flatMap(value => {
      const parsed = messageSchema.safeParse(value);
      return parsed.success ? [parsed.data] : [];
    });
  },
  async createMessage(userId, id, role, content) {
    const message = { id: randomUUID(), role, content, timestamp: Date.now() };
    const rows = await db.update(conversations).set({
      messages: sql`coalesce(${conversations.messages}, '[]'::jsonb) || ${JSON.stringify([message])}::jsonb`,
      lastMessageAt: new Date()
    }).where(and(eq(conversations.id,id),eq(conversations.userId,userId))).returning({id:conversations.id});
    if (!rows.length) throw new Error("Conversation not found");
    return message;
  },
};
