import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { transactions, users } from "@shared/schema";

const url = process.env.DWAI_CYCLE_TEST_DB_URL;

describe.skipIf(!url)("Plaid records are scoped to the account", () => {
  it("preserves independent owner transactions with the same provider ID", async () => {
    const target = new URL(url!);
    if (!["localhost", "127.0.0.1"].includes(target.hostname) || target.username !== "dwai_test") {
      throw new Error("Disposable local database required.");
    }
    process.env.DATABASE_URL = url!;
    const [{ db, pool }, { storage }] = await Promise.all([import("../db"), import("../storage")]);
    const owner = randomUUID();
    const other = randomUUID();
    const providerId = randomUUID();
    try {
      await db.insert(users).values([owner, other].map(id => ({ id, email: id + "@example.test" })));
      const reading = {
        plaidTransactionId: providerId, amount: -15, category: "Food", date: "2027-01-01", source: "plaid" as const,
      };
      const first = await storage.upsertTransactionByPlaidId({ ...reading, userId: owner });
      const second = await storage.upsertTransactionByPlaidId({ ...reading, userId: other, amount: -20 });
      expect(second.id).not.toBe(first.id);
      expect((await storage.upsertTransactionByPlaidId({ ...reading, userId: owner, amount: -18 })).id).toBe(first.id);

      await storage.deleteTransactionByPlaidId(providerId, owner);
      expect(await storage.getTransactions(owner)).toEqual([]);
      expect(await storage.getTransactions(other)).toEqual([expect.objectContaining({ id: second.id, amount: -20 })]);
    } finally {
      for (const id of [owner, other]) {
        await db.delete(transactions).where(eq(transactions.userId, id));
        await db.delete(users).where(eq(users.id, id));
      }
      await pool.end();
    }
  });
});
