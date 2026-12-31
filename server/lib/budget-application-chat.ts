import { normalizeLearningPreferences } from "@shared/learning-preferences";

const firstQuestion = "What still has to come out of that money?";
const otherCostsQuestion = "What else does that money need to cover?";
const foodQuestion = "What food do you already have available?";
const money = /\$\s*(\d{1,6})(?:\.(\d{2}))?(?!\d|[.,]\d)/g;
const budgetRequest = /\bbudget(?:s|ing)?\b.*\b(?:apply(?:ing)?|put(?:ting)? (?:it|that) into practice)\b/i;
const transit = /\b(?:bus|train|transit|fare|commute)\b/i;
const meals = /\b(?:dinner|meal|grocer|food)/i;
const reportsSettingAside = /\b(?:i(?:'ve|’ve)?\s+(?:already\s+)?(?:set aside|put aside|put it aside|paid)|already covered)\b/i;
const stop = /^(?:please,? )?stop\b|\b(?:just listen|give me space|general answer|regular chat|different topic|change (?:the )?subject|never mind)\b/i;

function amounts(text: string) {
  return Array.from(text.matchAll(money), ([, dollars, cents]) => Number(dollars) * 100 + Number(cents ?? "0"));
}

const usd = new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 2,
});
const dollars = (cents: number) => usd.format(cents / 100);

function startingAmount(text: string) {
  const values = amounts(text);
  if (budgetRequest.test(text) && /\b(?:i have|i only have|i've got|i’ve got)\b/i.test(text) && values.length === 1) {
    return values[0];
  }
}

function conversationTail(history: unknown) {
  if (!Array.isArray(history)) return [];
  return history.slice(-10).filter(
    (item): item is { role: "user" | "assistant"; content: string } =>
      item && (item.role === "user" || item.role === "assistant") &&
      typeof item.content === "string" && item.content.length <= 1000 && !item.isError,
  );
}

/** Guided discussion uses only what the person said in this conversation. It never records a financial action. */
export function budgetApplicationReply(message: string, options: unknown, history: unknown) {
  if (typeof options !== "object" || options === null || !("enabled" in options) || options.enabled !== true ||
      message.length > 1000 || stop.test(message)) return null;

  const { pace, depth, format } = normalizeLearningPreferences(options);
  const brief = pace === "one-step" || pace === "quick" || format === "listen" || depth === "overview";
  const detail = !brief && depth === "detailed";
  let response: string;
  if (startingAmount(message) !== undefined) {
    const setup = brief ? "You know how budgeting works. Let’s use what you have right now."
      : "You already understand the idea. Let’s start with what you actually have to pay for and work out what that leaves you.";
    response = `${setup} ${firstQuestion}`;
  } else {
    const turns = conversationTail(history);
    const last = turns.at(-1);
    if (last?.role !== "assistant") return null;
    const knownQuestion = [firstQuestion, otherCostsQuestion, foodQuestion].find(question => last.content.endsWith(question));
    if (!knownQuestion) return null;
    const original = turns.findLast(turn => turn.role === "user" && startingAmount(turn.content) !== undefined);
    const available = original && startingAmount(original.content);
    if (available === undefined) return null;

    const costs = amounts(message);
    if (reportsSettingAside.test(message) && transit.test(message) && knownQuestion !== firstQuestion) {
      response = "You’re saying the fare is taken care of. Do you want to talk through the next expense or leave it here?";
    } else if (knownQuestion === firstQuestion && transit.test(message) && costs.length === 1 &&
        !message.includes("?") && !/\b(?:or|maybe|at least|at most|about|around|roughly|between)\b/i.test(message)) {
      const fare = costs[0];
      const remaining = available - fare;
      if (remaining < 0) {
        response = `That fare is ${dollars(-remaining)} more than the ${dollars(available)} you mentioned. Is the full fare due before you have more money available?`;
      } else {
        const balance = format === "read"
          ? `**${dollars(available)} available − ${dollars(fare)} for travel = ${dollars(remaining)} left.**\n\n`
          : `If ${dollars(fare)} goes to travel, that leaves ${dollars(remaining)}. `;
        const explanation = detail ? "That is what’s left after travel, before any other expenses. " : "";
        response = `${balance}${explanation}${otherCostsQuestion}`;
      }
    } else if ((knownQuestion === firstQuestion || knownQuestion === otherCostsQuestion) &&
        meals.test(message) && /\b(?:i (?:still )?need|i (?:also )?have to|has to cover)\b/i.test(message) && !message.includes("?")) {
      response = `Meals are part of what the money needs to cover. ${foodQuestion}`;
    } else {
      return null;
    }
  }
  return { response, actionsTaken: [], applicationSupport: { listen: format === "listen" } };
}
