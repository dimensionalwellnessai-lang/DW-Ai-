import { agendaFor, dayBounds, type CycleInput } from "./operating-cycle";

export type Step = { title: string; instructions: string };
export type Journey = {
  revision: number;
  start: string;
  timezone: string;
  hour: number;
  paused: boolean;
  steps: Step[];
  position: number;
  taskId?: string;
  slot?: string;
  date?: string;
  lastVisit: number;
  reviewed?: number;
  synced?: number;
  problem?: string;
  log: { time: number; message: string }[];
};
export type JourneyView = {
  plan?: Journey;
  connected: boolean;
  available: boolean;
  day: number;
  away: boolean;
  suggestions: Step[];
  releasableBooking?: { start: string; end: string };
};
export function localDay(now: number, timezone: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export function elapsed(plan: Journey, now: number) {
  return Math.max(
    0,
    (Date.parse(localDay(now, plan.timezone)) - Date.parse(plan.start)) / 86400000
  );
}
export type Busy = { start: string; end: string };
export function chooseSlot(input: CycleInput, busy: Busy[], plan: Journey, now: number) {
  const [start, end] = dayBounds(now, plan.timezone);
  const agenda = agendaFor(input, start, end, plan.timezone);
  if (agenda.uncertain.length) return;
  const ranges = [...agenda.items, ...busy].map((b) => [Date.parse(b.start), Date.parse(b.end)])
    .filter(([start, end]) => start < end);
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone: plan.timezone,
    hour: "2-digit",
    hourCycle: "h23",
  });
  for (let t = start; t + 900000 <= end; t += 900000) {
    const hour = Number(format.format(t));
    if (hour < plan.hour || hour >= Math.min(23, plan.hour + 4) || t < now + 15 * 60000) continue;
    if (!ranges.some(([a, b]) => t < b && t + 900000 > a)) return new Date(t).toISOString();
  }
}
export function lesson(step: Step) {
  return (
    step.title +
    "\n" +
    step.instructions +
    "\nTry one small part for 10 minutes. What changed? Record what you did and where to pick up next."
  );
}
export function isCustomPlanCommand(message: string): boolean {
  return /^(?:\/plan|show my custom plan|where did i leave off in my custom plan)[?.!]?$/i.test(message.trim());
}
export function report(v: JourneyView) {
  const p = v.plan;
  if (!p) return "Open My Plan to choose your first step.";
  return [
    v.away ? "Welcome back. Pick up one step whenever you’re ready." : "",
    v.day > 90 ? "Custom plan • maintenance review" : "Custom plan • calendar day " + v.day + " since approval",
    p.position + " of " + p.steps.length + " steps recorded complete.",
    p.paused ? "Plan paused." : "",
    p.steps[p.position]
      ? lesson(p.steps[p.position])
      : "Review what worked and choose a routine to maintain.",
    p.problem,
    p.slot
      ? "Suggested time: " +
        new Date(p.slot).toLocaleString("en-US", { timeZone: p.timezone }) +
        " " +
        p.timezone
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}
