import { normalizeLearningPreferences } from "@shared/learning-preferences";

const firstQuestion = "What still has to come out of that money?";
const otherCostsQuestion = "What else does that money need to cover?";
const foodQuestion = "What food do you already have available?";
const availableQuestion = "How much of that paycheck is still available until your next check?";
const fareQuestion = "How much, if anything, do you still need for travel?";
const stop =
  /^(?:please,? )?stop\b|\b(?:just listen|give me space|general answer|regular chat|different topic|change (?:the )?subject|never mind|stop budgeting)\b/i;
const transit = /\b(?:bus|train|transit|fare|commute)\b/i;
const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const withCents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dollars = (cents: number) => (cents % 100 ? withCents : usd).format(cents / 100);

// Replace exactly one well-formed amount. The *whole* utterance must then
// match one of the narrow statements below, including its subject and tense.
// A number near a keyword alone is never evidence of a cost.
function statement(text: string) {
  const cleaned = text.trim().toLowerCase().replaceAll("’", "'").replace(/\s+/g, " ");
  const amount = /\$ *((?:[1-9]\d{0,2},\d{3}|0|[1-9]\d{0,5}))(?:\.(\d{2}))?/;
  const match = amount.exec(cleaned);
  if (!match || cleaned.includes("#")) return;
  const cents = Number(match[1].replace(",", "")) * 100 + Number(match[2] ?? "0");
  const words = cleaned.replace(amount, "#").replace(/[.!]$/, "");
  if (
    /^i (?:just )?(?:got paid|was paid|received) #[.,!]? (?:please )?help me (?:make a )?budget(?: until (?:my )?next (?:check|paycheck|payday)| until payday)?$/.test(
      words
    )
  ) {
    return { kind: "payday", cents };
  }
  if (
    /^(?:i (?:already )?(?:understand|know) how budgets? work(?:s)?,? but i need help (?:applying it|putting it into practice)[.] )?(?:i (?:only )?have|i've got) #(?: (?:left|available))?(?: until (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|payday|my next (?:check|paycheck)))?$/.test(
      words
    )
  ) {
    return { kind: words.includes("budget") ? "opening" : "available", cents };
  }
  if (/^#(?: (?:left|available))?$/.test(words)) return { kind: "amount", cents };
  if (
    /^(?:# (?:has to go (?:toward|towards|to)|for) (?:the )?(?:bus(?: fare)?|train|transit|fare|commute)(?: to work)?|(?:the |my )?(?:bus(?: fare)?|train|transit|fare|commute) (?:costs|is|will cost) #|i (?:need|owe) # for (?:the )?(?:bus|train|commute|fare|transit))$/.test(
      words
    )
  ) {
    return { kind: "fare", cents };
  }
}

type Turn = { role: "user" | "assistant"; content: string };
function tail(history: unknown): Turn[] {
  if (!Array.isArray(history)) return [];
  const turns: Turn[] = [];
  // Do not stitch across malformed turns, errors or missing replies.
  for (const item of history.slice(-10)) {
    if (
      !item ||
      !["user", "assistant"].includes(item.role) ||
      item.isError ||
      typeof item.content !== "string" ||
      item.content.length > 1000
    )
      turns.length = 0;
    else turns.push(item);
  }
  return turns;
}

const stage = (turns: Turn[], question: string) =>
  turns.at(-1)?.role === "assistant" &&
  turns.at(-1)?.content.endsWith(question) &&
  turns.at(-2)?.role === "user";
function followsPayday(turns: Turn[]) {
  return stage(turns, availableQuestion) && statement(turns.at(-2)!.content)?.kind === "payday";
}
function confirmedFunds(turns: Turn[]) {
  if (!stage(turns, firstQuestion)) return;
  const entry = statement(turns.at(-2)!.content);
  if (
    entry?.kind === "opening" ||
    (entry && ["amount", "available"].includes(entry.kind) && followsPayday(turns.slice(0, -2)))
  )
    return entry.cents;
}
function disputedFare(text: string) {
  return (
    transit.test(text) &&
    /\b(?:not|no|never|wrong|incorrect|isn't|wasn't|won't|don't|didn't|doesn't|can't)\b/i.test(
      text.replaceAll("’", "'")
    )
  );
}
function availableForFare(turns: Turn[]) {
  if (stage(turns, fareQuestion) && disputedFare(turns.at(-2)!.content)) {
    const previous = turns.slice(0, -2);
    if (
      stage(previous, otherCostsQuestion) &&
      statement(previous.at(-2)!.content)?.kind === "fare"
    ) {
      return confirmedFunds(previous.slice(0, -2));
    }
    return confirmedFunds(previous);
  }
  return confirmedFunds(turns);
}

/** Discussion only. Use explicit amounts in adjacent turns of this conversation. */
export function budgetApplicationReply(message: string, options: unknown, history: unknown) {
  if (
    typeof options !== "object" ||
    options === null ||
    !("enabled" in options) ||
    options.enabled !== true ||
    message.length > 1000 ||
    stop.test(message)
  )
    return null;
  const { pace, depth, format } = normalizeLearningPreferences(options);
  const brief =
    pace === "one-step" || pace === "quick" || format === "listen" || depth === "overview";
  const turns = tail(history);
  const input = statement(message);
  const reply = (response: string) => ({
    response,
    actionsTaken: [],
    applicationSupport: { listen: format === "listen" },
  });
  if (input?.kind === "payday")
    return reply("Let’s plan around what you can actually use. " + availableQuestion);
  if (
    input?.kind === "opening" ||
    (input && ["available", "amount"].includes(input.kind) && followsPayday(turns))
  ) {
    return reply(
      (brief
        ? "Let’s start with the essentials. "
        : "We can work through one expense at a time. ") + firstQuestion
    );
  }
  const available = availableForFare(turns);
  const afterTravel =
    stage(turns, otherCostsQuestion) &&
    statement(turns.at(-2)!.content)?.kind === "fare" &&
    availableForFare(turns.slice(0, -2)) !== undefined;
  if ((available !== undefined || afterTravel) && disputedFare(message)) {
    return reply("I’ll leave that fare out of the calculation. " + fareQuestion);
  }
  if (
    available !== undefined &&
    input &&
    (input.kind === "fare" || (input.kind === "amount" && stage(turns, fareQuestion)))
  ) {
    const fare = input.cents,
      remaining = available - fare;
    if (remaining < 0)
      return reply(
        "That fare is " +
          dollars(-remaining) +
          " more than the " +
          dollars(available) +
          " you mentioned. Is the full fare due before you have more money available?"
      );
    const balance =
      format === "read"
        ? "**" +
          dollars(available) +
          " available − " +
          dollars(fare) +
          " for travel = " +
          dollars(remaining) +
          " left.**\n\n"
        : "If " + dollars(fare) + " goes to travel, that leaves " + dollars(remaining) + ". ";
    return reply(
      balance +
        (!brief && depth === "detailed"
          ? "That is what’s left after travel, before any other expenses. "
          : "") +
        otherCostsQuestion
    );
  }
  if (
    afterTravel &&
    /^i (?:already )?(?:set aside|paid|put aside) (?:the |my )?(?:bus fare|fare|commute)[.!]?$/i.test(
      message.trim()
    )
  ) {
    return reply(
      "You’re saying the fare is taken care of. Do you want to talk through the next expense or leave it here?"
    );
  }
  if (
    (available !== undefined || afterTravel) &&
    /^i (?:still |also )?(?:need|have) to (?:cover|buy|pay for) (?:(?:two|three|my|some) )?(?:dinners?|meals?|groceries|food)[.!]?$/i.test(
      message.trim()
    )
  ) {
    return reply("Meals are part of what the money needs to cover. " + foodQuestion);
  }
  return null;
}
