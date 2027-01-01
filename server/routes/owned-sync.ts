import type { Express, RequestHandler } from "express";
import { and, eq, inArray, asc, desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db";
import {
  aiSyncItems as items,
  aiSyncSessions as sessions,
  calendarEvents,
  conversations,
  aiSyncSessionUpdateSchema,
  aiSyncItemUpdateSchema,
  insertAiSyncItemSchema,
  insertAiSyncSessionSchema,
  type AiSyncItem,
} from "@shared/schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
const ownerSession = (owner: string, id: string) =>
  and(eq(sessions.id, id), eq(sessions.userId, owner));
const parent = (tx: Tx, owner: string) =>
  tx.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, owner));
const missing = () => new Failure(404);
class Failure extends Error {
  constructor(readonly status: number) {
    super();
  }
}
async function checkLink(tx: Tx, owner: string, id?: string | null) {
  if (id == null) return;
  const [found] = await tx
    .select({ id: conversations.id })
    .from(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.userId, owner)))
    .for("key share");
  if (!found) throw missing();
}
const dates = {
  startTime: z
    .string()
    .datetime({ offset: true })
    .transform((s) => new Date(s))
    .nullish(),
  endTime: z
    .string()
    .datetime({ offset: true })
    .transform((s) => new Date(s))
    .nullish(),
};
const createItem = insertAiSyncItemSchema
  .extend(dates)
  .omit({ decidedAt: true, userDecision: true })
  .strict();
const editItem = aiSyncItemUpdateSchema.extend(dates).omit({ decidedAt: true }).strict();

async function decide(tx: Tx, owner: string, item: AiSyncItem, choice: "accepted" | "rejected") {
  if (item.userDecision === choice) return item;
  if (item.userDecision || item.status === "accepted" || item.status === "rejected") {
    if (item.status === choice && !item.userDecision) return item;
    throw new Failure(409);
  }
  if (choice === "accepted" && item.itemType === "event" && item.startTime && item.title) {
    await tx.insert(calendarEvents).values({
      userId: owner,
      title: item.title,
      description: item.description,
      startTime: item.startTime.toISOString(),
      endTime: (item.endTime ?? new Date(+item.startTime + 3600000)).toISOString(),
      isRecurring: !!item.recurrencePattern,
      recurrenceRule: item.recurrencePattern,
      dimensionTags: item.dimensionTags,
    });
  }
  const [updated] = await tx
    .update(items)
    .set({ status: choice, userDecision: choice, decidedAt: new Date() })
    .where(
      and(
        eq(items.id, item.id),
        eq(items.sessionId, item.sessionId),
        inArray(items.sessionId, parent(tx, owner))
      )
    )
    .returning();
  if (!updated) throw missing();
  return updated;
}

// Both server entry points use the same authority checks and transaction boundaries.
export function registerOwnedSync(app: Express, auth: RequestHandler) {
  type Action = (
    tx: Tx,
    owner: string,
    params: Record<string, string>,
    body: unknown
  ) => Promise<unknown>;
  const handle =
    (action: Action): RequestHandler =>
    async (req, res) => {
      try {
        const result = await db.transaction((tx) =>
          action(tx, req.session.userId!, req.params as Record<string, string>, req.body ?? {})
        );
        res.json(result);
      } catch (e) {
        const code = e instanceof Failure ? e.status : e instanceof z.ZodError ? 400 : 500;
        res
          .status(code)
          .json({
            error:
              code === 404
                ? "Sync record not found"
                : code === 409
                  ? "Decision already recorded"
                  : code === 400
                    ? "Invalid sync request"
                    : "Sync unavailable",
          });
      }
    };
  const base = "/api/sync/sessions",
    path = "/api/sync/items";
  app.get(
    base,
    auth,
    handle(async (tx, owner) =>
      tx.select().from(sessions).where(eq(sessions.userId, owner)).orderBy(desc(sessions.startedAt))
    )
  );
  const children = (tx: Tx, owner: string, id: string) =>
    tx
      .select()
      .from(items)
      .where(and(eq(items.sessionId, id), inArray(items.sessionId, parent(tx, owner))))
      .orderBy(asc(items.createdAt));
  app.get(
    base + "/active",
    auth,
    handle(async (tx, owner) => {
      const [session] = await tx
        .select()
        .from(sessions)
        .where(and(eq(sessions.userId, owner), eq(sessions.status, "processing")))
        .orderBy(desc(sessions.startedAt))
        .limit(1);
      if (!session) return null;
      const rows = await children(tx, owner, session.id);
      const groupedItems: Record<string, AiSyncItem[]> = Object.create(null);
      for (const row of rows)
        if (row.recurrenceGroupKey) (groupedItems[row.recurrenceGroupKey] ??= []).push(row);
      return {
        session,
        items: rows,
        groupedItems,
        ungroupedItems: rows.filter((row) => !row.recurrenceGroupKey),
      };
    })
  );
  app.get(
    base + "/:id",
    auth,
    handle(async (tx, owner, { id }) => {
      const [session] = await tx.select().from(sessions).where(ownerSession(owner, id));
      if (!session) throw missing();
      return { session, items: await children(tx, owner, id) };
    })
  );
  app.post(
    base,
    auth,
    handle(async (tx, owner, _, body) => {
      const data = insertAiSyncSessionSchema.partial().parse(body);
      await checkLink(tx, owner, data.conversationId);
      const [created] = await tx
        .insert(sessions)
        .values({
          userId: owner,
          conversationId: data.conversationId,
          status: "processing",
          totalItems: data.totalItems ?? 0,
          sourceType: data.sourceType ?? "chat",
        })
        .returning();
      return created;
    })
  );
  app.patch(
    base + "/:id",
    auth,
    handle(async (tx, owner, { id }, body) => {
      const data = aiSyncSessionUpdateSchema.parse(body);
      if (!Object.keys(data).length) throw new Failure(400);
      await checkLink(tx, owner, data.conversationId);
      const [updated] = await tx
        .update(sessions)
        .set(data)
        .where(ownerSession(owner, id))
        .returning();
      if (!updated) throw missing();
      return updated;
    })
  );
  app.post(
    path,
    auth,
    handle(async (tx, owner, _, body) => {
      const batch = Array.isArray(body);
      const rows = z
        .array(createItem)
        .min(1)
        .max(500)
        .parse(batch ? body : [body]);
      const ids = Array.from(new Set(rows.map((r) => r.sessionId)));
      const owned = await tx
        .select({ id: sessions.id })
        .from(sessions)
        .where(and(inArray(sessions.id, ids), eq(sessions.userId, owner)))
        .orderBy(sessions.id)
        .for("update");
      if (owned.length !== ids.length) throw missing();
      const created = await tx
        .insert(items)
        .values(rows.map((r) => ({ ...r, status: "pending" })))
        .returning();
      return batch ? created : created[0];
    })
  );
  app.patch(
    path + "/:id",
    auth,
    handle(async (tx, owner, { id }, body) => {
      const data = editItem.parse(body);
      const where = and(eq(items.id, id), inArray(items.sessionId, parent(tx, owner)));
      const [row] = await tx.select().from(items).where(where).for("update");
      if (!row) throw missing();
      const choice = data.userDecision ?? data.status;
      if (choice === "accepted" || choice === "rejected") {
        if (data.status && data.status !== choice) throw new Failure(400);
        return decide(tx, owner, row, choice);
      }
      if (!Object.keys(data).length || data.userDecision !== undefined) throw new Failure(400);
      if (row.userDecision || ["accepted", "rejected"].includes(row.status)) throw new Failure(409);
      const [updated] = await tx.update(items).set(data).where(where).returning();
      return updated;
    })
  );
  for (const action of ["accept", "reject"] as const) {
    app.post(
      path + "/group/:sessionId/:groupKey/" + action,
      auth,
      handle(async (tx, owner, { sessionId, groupKey }) => {
        const [locked] = await tx
          .select({ id: sessions.id })
          .from(sessions)
          .where(ownerSession(owner, sessionId))
          .for("update");
        if (!locked) throw missing();
        const rows = await tx
          .select()
          .from(items)
          .where(
            and(
              eq(items.sessionId, sessionId),
              eq(items.recurrenceGroupKey, groupKey),
              inArray(items.sessionId, parent(tx, owner))
            )
          )
          .orderBy(items.id)
          .for("update");
        if (!rows.length) throw missing();
        for (const row of rows)
          await decide(tx, owner, row, action === "accept" ? "accepted" : "rejected");
        return action === "accept"
          ? { success: true, itemsAccepted: rows.length }
          : { success: true };
      })
    );
  }
}
