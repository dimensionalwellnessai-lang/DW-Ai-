import { describe, expect, it } from "vitest";
import { budgetApplicationReply } from "../lib/budget-application-chat";

const opening =
  "I understand how budgets work, but I need help applying it. I have $40 until Friday.";
const busFare = "$12 has to go toward the bus to work.";
const listen = { enabled: true, format: "listen", pace: "one-step", depth: "flexible" };
const user = (content: string) => ({ role: "user", content });
const assistant = (content: string) => ({ role: "assistant", content });
const first = budgetApplicationReply(opening, listen, [])!;
const firstPair = [user(opening), assistant(first.response)];

describe("local budget application conversation", () => {
  it("asks once about the person's constraint, then uses their answer", () => {
    expect(first.response).toContain("What still has to come out of that money?");
    expect(first.response.match(/\?/g)).toHaveLength(1);
    const second = budgetApplicationReply(busFare, listen, firstPair)!;
    expect(second).toEqual({
      response: "If $12 goes to travel, that leaves $28. What else does that money need to cover?",
      actionsTaken: [],
      applicationSupport: { listen: true },
    });
    const history = [...firstPair, user(busFare), assistant(second.response)];
    expect(budgetApplicationReply("I need to cover two dinners.", listen, history)?.response).toBe(
      "Meals are part of what the money needs to cover. What food do you already have available?"
    );
    expect(budgetApplicationReply("I already set aside the fare.", listen, history)).toMatchObject({
      response: expect.stringContaining("You’re saying the fare is taken care of."),
      actionsTaken: [],
    });
  });

  it("renders an itemized balance and explanatory context for reading at a detailed pace", () => {
    expect(
      budgetApplicationReply(
        "$12.75 for the bus.",
        { ...listen, format: "read", pace: "steady", depth: "detailed" },
        firstPair
      )
    ).toMatchObject({
      response: expect.stringContaining(
        "**$40 available − $12.75 for travel = $27.25 left.**\n\nThat is what’s left after travel, before any other expenses."
      ),
      applicationSupport: { listen: false },
    });
    expect(budgetApplicationReply("$41 for transit.", listen, firstPair)?.response).toContain(
      "$1 more"
    );
  });

  it("leaves general conversation, opt-outs and uncertain amounts to normal routing", () => {
    expect(budgetApplicationReply(busFare, { ...listen, enabled: false }, firstPair)).toBeNull();
    expect(budgetApplicationReply("What causes a rainbow?", listen, firstPair)).toBeNull();
    expect(budgetApplicationReply("How do budgets work?", listen, [])).toBeNull();
    expect(budgetApplicationReply("About $12 for bus fare.", listen, firstPair)).toBeNull();
    expect(budgetApplicationReply("Is $12 enough for the bus?", listen, firstPair)).toBeNull();
    expect(budgetApplicationReply("$12 or $14 for transit.", listen, firstPair)).toBeNull();
    expect(budgetApplicationReply(busFare, listen, [assistant(first.response)])).toBeNull();
    expect(
      budgetApplicationReply(busFare, listen, [
        ...firstPair,
        user("What causes a rainbow?"),
        assistant("Let's talk about light."),
      ])
    ).toBeNull();
  });
});

const payday = "I just got paid $1,200. Help me budget until my next check";
const pair = (message: string, history: ReturnType<typeof user>[] = []) => {
  const answer = budgetApplicationReply(message, listen, history)!;
  expect(answer.actionsTaken).toEqual([]);
  expect(answer.response.match(/\?/g)).toHaveLength(1);
  return [...history, user(message), assistant(answer.response)];
};

describe("confirmation before doing budget arithmetic", () => {
  it("distinguishes pay from confirmed available funds", () => {
    const pay = pair(payday);
    expect(pay.at(-1)?.content).toContain("still available");
    expect(budgetApplicationReply(busFare, listen, pay)).toBeNull();
    const funds = pair("$1,000.50", pay);
    expect(pair("The bus costs $12.", funds).at(-1)?.content).toContain("$988.50");
    expect(pair(busFare, pair("I have $1,200 left.", pay)).at(-1)?.content).toContain("$1,188");
  });
  it("can correct a disputed fare without charging it twice", () => {
    for (const turns of [firstPair, pair(busFare, firstPair)]) {
      const disputed = pair("The bus doesn’t cost $12.", turns);
      expect(disputed.at(-1)?.content).not.toContain("$");
      expect(pair("$8", disputed).at(-1)?.content).toContain("$32");
    }
  });
  it.each([
    "What if the bus costs $12?",
    "The bus costs $12 or $17.",
    "Maybe $12 for the bus.",
    "She said ‘$12 for the bus.’",
    '"The bus costs $12."',
    "I don’t need $12 for the bus.",
    "The bus costs $12 per day",
    "I already paid $12 for the bus",
    "Stop. $12 for transit.",
    "Just listen. The bus costs $12.",
    "The bus costs $12, groceries are 20",
    "$12,00 for the bus.",
    "If I took the bus, it would cost $12.",
    "My friend needs $12 for the bus.",
  ])("doesn't deduct %s", (message) => {
    const reply = budgetApplicationReply(message, listen, firstPair);
    expect(reply?.response ?? "").not.toMatch(/\$|left|leaves/);
    expect(reply?.actionsTaken ?? []).toEqual([]);
  });
  it("does not resume from stale prompts, gaps, a quote or an unconfirmed balance", () => {
    for (const message of [
      payday.replace("1,200", "1,20"),
      '"' + payday + '"',
      "If " + payday,
      payday + " or $800",
      "Stop " + payday,
    ]) {
      expect(budgetApplicationReply(message, listen, [])).toBeNull();
    }
    for (const gap of [user("Stop"), user("That's a quote."), { isError: true }, null]) {
      expect(
        budgetApplicationReply(busFare, listen, [...firstPair, gap, assistant(first.response)])
      ).toBeNull();
    }
    expect(budgetApplicationReply(payday, { ...listen, enabled: false }, [])).toBeNull();
  });
});
