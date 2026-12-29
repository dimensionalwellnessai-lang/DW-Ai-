import { z } from "zod";
import { ids, moves, timed, fromNotes, type Move } from "./guided-workout";
import { guidedCalendarKey, guidedCalendarReceiptSchema, guidedCalendarSourceSchema, type GuidedCalendarStatus } from "./guided-calendar-outcome";

export const activities = {
  cook: "Cook",
  workout: "Work out",
  pray: "Pray or meditate",
  clean: "Clean",
  study: "Study",
  ready: "Get ready",
  budget: "Budget",
  reflect: "Reflect",
  shop: "Shop",
  create: "Create",
  custom: "Something else",
} as const;
export type Activity = keyof typeof activities;
export const kinds = Object.keys(activities) as Activity[];
const step = z
  .object({
    text: z.string().trim().min(1).max(6000),
    seconds: z.number().int().min(0).max(86400),
    move: z.enum(ids as [Move, ...Move[]]).optional(),
    rest: z.boolean().optional(),
  })
  .strict();
export type Cue = z.infer<typeof step>;
export const cue = (text: string, seconds = 0): Cue => ({ text, seconds });
export const planSchema = z
  .object({
    kind: z.enum(kinds as [Activity, ...Activity[]]),
    title: z.string().trim().min(1).max(300),
    steps: z.array(step).min(1).max(100),
    calendarSource: guidedCalendarSourceSchema.optional(),
  })
  .strict()
  .refine((p) => JSON.stringify(p).length < 40000);
export type Plan = z.infer<typeof planSchema>;
export type Launch = { kind?: Activity; plan?: Plan };

export function isSameGuidedActivity(saved: Plan, requested: Plan): boolean {
  if (saved.calendarSource && requested.calendarSource) {
    return guidedCalendarKey(saved.calendarSource) === guidedCalendarKey(requested.calendarSource);
  }
  if (saved.calendarSource || requested.calendarSource) return false;
  // JSONB can return old saved plans with a different object key order.
  const parsed = planSchema.safeParse(saved);
  const draft = planSchema.safeParse(requested);
  return parsed.success && draft.success && JSON.stringify(parsed.data) === JSON.stringify(draft.data);
}
export const sessionSchema = z
  .object({
    plan: planSchema,
    logKey: z.string().uuid().optional(),
    index: z.number().int().nonnegative(),
    remaining: z.number().int().min(0).max(86400),
    deadline: z.number().int().positive().nullable(),
    marks: z.array(z.enum(["done", "skipped"])).max(100),
    note: z.string().max(1000),
    conversation:z.array(z.object({question:z.string().max(1000),answer:z.string().max(3000),source:z.enum(["local","provider"])}).strict()).max(12).optional(),
    timers:z.array(z.object({id:z.string().uuid(),label:z.string().trim().min(1).max(80),deadline:z.number().int().positive()}).strict()).max(8).optional(),
    effort: z.enum(["easy", "right", "hard"]).optional(),
    calendarReceipt: guidedCalendarReceiptSchema.optional(),
  })
  .strict()
  .refine(
    (s) =>
      s.index === s.marks.length &&
      s.index <= s.plan.steps.length &&
      (!s.deadline || s.index < s.plan.steps.length) &&
      (!s.timers || new Set(s.timers.map(t=>t.id)).size===s.timers.length)
  );
export type Session = z.infer<typeof sessionSchema>;
export const recordSchema = z
  .object({ revision: z.number().int().nonnegative(), session: sessionSchema.nullable() })
  .strict();
export type RecordState = z.infer<typeof recordSchema>;
export function begin(plan: Plan): Session {
  return {
    plan,
    ...(plan.kind === "workout" ? { logKey: crypto.randomUUID() } : {}),
    index: 0,
    remaining: plan.steps[0].seconds,
    deadline: null,
    marks: [],
    note: "",
  };
}
export const left = (s: Session, now: number) =>
  s.deadline === null ? s.remaining : Math.max(0, Math.ceil((s.deadline - now) / 1000));
export function change(
  s: Session,
  action: "start" | "pause" | "done" | "skip" | "back" | "restart" | "shorter",
  now: number
): Session {
  const step = s.plan.steps[s.index];
  if (action === "back") {
    if (!s.index) return s;
    const index = s.index - 1;
    return {
      ...s,
      index,
      remaining: s.plan.steps[index].seconds,
      deadline: null,
      marks: s.marks.slice(0, index),
    };
  }
  if (!step) return s;
  if (action === "start")
    return s.deadline || !s.remaining ? s : { ...s, deadline: now + 1000 * s.remaining };
  if (action === "pause") return { ...s, remaining: left(s, now), deadline: null };
  if (action === "restart") return { ...s, remaining: step.seconds, deadline: null };
  if (action === "shorter") return { ...s, remaining: Math.min(120, left(s, now)), deadline: null };
  return {
    ...s,
    index: s.index + 1,
    marks: [...s.marks, action === "done" ? "done" : "skipped"],
    deadline: null,
    remaining: s.plan.steps[s.index + 1]?.seconds ?? 0,
  };
}
/** Reporting an outcome never changes step marks or completes the calendar. */
export function reportGuidedCalendar(
  record: RecordState,
  expectedRevision: number,
  status: GuidedCalendarStatus,
  now: number,
): RecordState | null {
  const session = record.session;
  if (!session?.plan.calendarSource) return null;
  const receipt = session.calendarReceipt;
  if (receipt?.revision === expectedRevision + 1 && receipt.status === status) return record;
  if (record.revision !== expectedRevision) return null;
  const revision = record.revision + 1;
  return {
    revision,
    session: {
      ...change(session, "pause", now),
      calendarReceipt: { revision, status, reportedAt: new Date(now).toISOString() },
    },
  };
}

const aliases: Record<string, Activity> = {
  cook: "cook",
  "make dinner": "cook",
  "make breakfast": "cook",
  "meal prep": "cook",
  "work out": "workout",
  workout: "workout",
  exercise: "workout",
  pray: "pray",
  meditate: "pray",
  clean: "clean",
  "clean up": "clean",
  study: "study",
  learn: "study",
  "get ready": "ready",
  budget: "budget",
  reflect: "reflect",
  journal: "reflect",
  shop: "shop",
  "go shopping": "shop",
  create: "create",
  "make content": "create",
};
export function intent(message: string): Launch | null {
  const value = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, "")
    .replace(/^dw[, ]+/, "")
    .replace(/^(?:actually[, ]+|please |can you |could you |will you |would you )+/,"")
    .replace(/\s+/g, " ");
  if (
    [
      "do this with me",
      "do it with dw",
      "/together",
      "resume my session",
      "do it with me",
      "let's do this together",
      "let us do this together",
      "resume our session",
      "do that with me",
    ].includes(value)
  )
    return {};
  const key = value.replace(/ with me$/, "");
  return key !== value && Object.hasOwn(aliases, key) ? { kind: aliases[key] } : null;
}
export function practice(list: Move[], sets = 1, reps = 8): Plan {
  const steps = [
    cue(
      "Check your energy, space and equipment. Skip any uncomfortable movement. Stop for pain or dizziness."
    ),
  ];
  for (const k of list) {
    const [name, , form, avoid] = moves[k];
    const count = timed(k) ? 1 : sets;
    for (let i = 1; i <= count; i++) {
      steps.push({
        move: k,
        text:
          name +
          ". " +
          (timed(k) ? "" : "Set " + i + " of " + count + ", up to " + reps + " reps. ") +
          form +
          ". Avoid " +
          avoid +
          ".",
        seconds: timed(k) ? (k === "march" ? 180 : k === "walk" ? 600 : 120) : 0,
      });
      if (i < count) steps.push({ ...cue("Rest. Continue only when ready.", 45), rest: true });
    }
  }
  return { kind: "workout", title: "Guided movement", steps };
}
export function starter(kind: Activity): Plan {
  const templates: Record<Activity, Cue[]> = {
    cook: [
      cue(
        "Choose a recipe and check what you have against its ingredients, allergies and preferences. Paste the recipe steps below or open a saved recipe."
      ),
      cue("Wash hands, clear the counter and gather ingredients and tools."),
      cue("Prepare one ingredient at a time. Follow the recipe’s method and safety instructions."),
      cue(
        "Check the recipe’s doneness guidance before serving. Turn off appliances and put leftovers away."
      ),
    ],
    workout: practice(["march", "chair", "wall", "cool"]).steps,
    pray: [
      cue(
        "Find a comfortable position. Breathe naturally. Choose silence or prayer in your own tradition.",
        120
      ),
      cue(
        "Name something you’re grateful for. If you wish, offer a prayer in your own words.",
        180
      ),
      cue("What can you influence today? What can you let go of?", 180),
      cue("Choose one value and one moment when you’ll practice it.", 120),
    ],
    clean: [
      cue("Pick one small surface. Gather a bag and a basket.", 60),
      cue("Collect visible trash from this area.", 120),
      cue("Return items that belong nearby. Put the rest in the basket.", 180),
      cue("Wipe the surface and put supplies away.", 120),
    ],
    study: [
      cue("What do you want to explain by the end? Open the assigned source."),
      cue("Read or watch one short section. Pick the central claim.", 300),
      cue("Close the source. Explain the idea in your own words and give an example."),
      cue("Check your explanation against the source. What did you miss? Try again."),
    ],
    ready: [
      cue("Drink water and get oriented.", 300),
      cue("Choose a quiet intention for the day.", 600),
      cue("Move at a comfortable pace or rest.", 1200),
      cue("Wash, groom and dress.", 1200),
      cue("Have breakfast.", 900),
      cue("Pack food, water, keys and anything needed today.", 900),
      cue("Check the next commitment and allow travel time.", 300),
    ],
    budget: [
      cue("Open your current records. Choose a period and verify available funds."),
      cue("List essentials and bills due before the next income date."),
      cue("Compare the remaining amount with planned spending. Check for missing transactions."),
      cue("Choose one adjustment to review. No payments or transfers are made."),
    ],
    reflect: [
      cue("Pause for a moment. You can leave any question unanswered.", 60),
      cue("What happened? Separate what you observed from what you inferred."),
      cue("What was within your influence?"),
      cue("Choose one kind next step, or give yourself permission to rest."),
    ],
    shop: [
      cue("Check what you already have and set a spending limit."),
      cue("Choose the essentials first. Compare unit prices and suitable alternatives."),
      cue("Check the total against your limit before deciding what to keep."),
    ],
    create: [
      cue("Choose one real experience you’re comfortable sharing and the person it might help."),
      cue("Draft an opening question or a line that gets to the point.", 120),
      cue("Give one concrete example, a realization and an action the audience can try.", 300),
      cue("Read it aloud. Check facts and remove anything private. Leave it as a draft."),
    ],
    custom: [
      cue("Name the outcome and gather what you need."),
      cue("Take the smallest useful action.", 120),
      cue("Check what changed. Choose the next step or stop here."),
    ],
  };
  return { kind, title: activities[kind] + " with DW", steps: templates[kind] };
}
export function feedback(s: Session) {
  const done = s.marks.filter((m, i) => m === "done" && !s.plan.steps[i].rest).length;
  return (
    done +
    " steps confirmed, " +
    s.marks.filter((m, i) => m === "skipped" && !s.plan.steps[i].rest).length +
    " skipped. " +
    (s.effort === "hard"
      ? "Next time, start with just one small step or take a break."
      : s.effort === "easy"
        ? "Keep what worked and choose one new challenge when ready."
        : "What would you keep next time?")
  );
}

export function agendaPlan(item: { title: string; description?: string | null }): Plan {
  const notes = item.description || "";
  const list = fromNotes(notes);
  if (!list.length)
    return {
      kind: "custom",
      title: item.title,
      steps: [
        cue(item.title),
        ...notes
          .split("\n")
          .filter((t) => t.trim())
          .map((t) => cue(t)),
      ],
    };
  return {
    kind: "workout",
    title: item.title,
    steps: [
      cue("Read the scheduled dose. Skip alternatives that are not assigned."),
      cue(notes),
      ...list.map((move) => ({
        move,
        seconds: 0,
        text:
          moves[move][0] +
          ". Follow the scheduled dose. " +
          moves[move][2] +
          ". Avoid " +
          moves[move][3] +
          ".",
      })),
    ],
  };
}
