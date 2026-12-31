import { describe, expect, it } from "vitest";
import { budgetApplicationReply } from "../lib/budget-application-chat";

const opening = "I understand how budgets work, but I need help applying it. I have $40 until Friday.";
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
    expect(budgetApplicationReply("I need to cover two dinners.", listen, history)?.response)
      .toBe("Meals are part of what the money needs to cover. What food do you already have available?");
    expect(budgetApplicationReply("I already set aside the fare.", listen, history)).toMatchObject({
      response: expect.stringContaining("You’re saying the fare is taken care of."),
      actionsTaken: [],
    });
  });

  it("renders an itemized balance and explanatory context for reading at a detailed pace", () => {
    expect(budgetApplicationReply("$12.75 for the bus.", { ...listen, format: "read", pace: "steady", depth: "detailed" }, firstPair))
      .toMatchObject({
        response: expect.stringContaining("**$40 available − $12.75 for travel = $27.25 left.**\n\nThat is what’s left after travel, before any other expenses."),
        applicationSupport: { listen: false },
      });
    expect(budgetApplicationReply("$41 for transit.", listen, firstPair)?.response).toContain("$1 more");
  });

  it("leaves general conversation, opt-outs and uncertain amounts to normal routing", () => {
    expect(budgetApplicationReply(busFare, { ...listen, enabled: false }, firstPair)).toBeNull();
    expect(budgetApplicationReply("What causes a rainbow?", listen, firstPair)).toBeNull();
    expect(budgetApplicationReply("How do budgets work?", listen, [])).toBeNull();
    expect(budgetApplicationReply("About $12 for bus fare.", listen, firstPair)).toBeNull();
    expect(budgetApplicationReply("Is $12 enough for the bus?", listen, firstPair)).toBeNull();
    expect(budgetApplicationReply("$12 or $14 for transit.", listen, firstPair)).toBeNull();
    expect(budgetApplicationReply(busFare, listen, [assistant(first.response)])).toBeNull();
    expect(budgetApplicationReply(busFare, listen, [...firstPair, user("What causes a rainbow?"), assistant("Let's talk about light.")])).toBeNull();
  });
});
