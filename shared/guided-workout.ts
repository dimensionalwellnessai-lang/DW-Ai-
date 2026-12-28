import { z } from "zod";
export const moves = {
  march: [
    "Easy march",
    "Hips and legs",
    "Stand tall and alternate low knee lifts",
    "forcing high knees",
    "47yOXNRn5ls",
  ],
  chair: [
    "Chair sit-to-stand",
    "Thighs and glutes",
    "Feet flat, lean forward, rise and lower slowly",
    "dropping into the seat",
    "Dg20pIkkzh8",
  ],
  row: [
    "Seated band row",
    "Back and biceps",
    "Secure band around both midfeet, draw elbows back",
    "shrugging or letting the band slip",
    "SgmTwc5keKk",
  ],
  wall: [
    "Wall push-up",
    "Chest and triceps",
    "Hands at shoulder height, body straight",
    "sagging hips",
    "eQJ-8nD5UvE",
  ],
  bridge: [
    "Glute bridge",
    "Glutes and hamstrings",
    "Feet flat, lift hips gently",
    "arching the lower back",
    "PPNCe7nX3Fc",
  ],
  mini: [
    "Supported mini squat",
    "Thighs and glutes",
    "Hold stable support and bend slightly",
    "knees collapsing inward",
    "Ubh9yjgBR8s",
  ],
  walk: [
    "Indoor walk",
    "Legs and aerobic endurance",
    "Use easy steps at talking pace",
    "rushing to match the instructor",
    "HaSFRSnRsXk",
  ],
  shoulder: [
    "Shoulder rolls",
    "Shoulders and upper back",
    "Make small relaxed circles",
    "forcing the range",
    "X7NtgY9kCCM",
  ],
  calf: [
    "Standing calf stretch",
    "Calves",
    "Keep rear heel down and toes forward",
    "bouncing",
    "uuVyVuSbXrA",
  ],
  press: [
    "Seated band chest press",
    "Chest and triceps",
    "Band behind upper back, press forward slowly",
    "placing the band across the neck",
    "m405wp5cD-s",
  ],
  cool: [
    "Cool-down stretches",
    "Whole body",
    "Slow down and breathe comfortably",
    "stretching into pain",
    "Z_d4rVxZTmY",
  ],
  arm: [
    "Arm circles",
    "Shoulders",
    "Start with small circles",
    "swinging forcefully",
    "mwDgFY86zck",
  ],
  bent: [
    "Bent-over band row",
    "Upper back and biceps",
    "Secure band under feet and hinge with neutral spine",
    "rounding the back",
    "vR9KcvzLqVo",
  ],
  curl: ["Band curl", "Biceps", "Keep elbows close to ribs", "swinging your torso", "GhNxjZYzsMA"],
  hinge: [
    "Hip hinge",
    "Glutes and hamstrings",
    "Soften knees and push hips back",
    "rounding your spine",
    "XNVp6nWH2m8",
  ],
  knee: [
    "Seated knee extension",
    "Thighs",
    "Sit tall and straighten one leg slowly",
    "kicking rapidly",
    "HB0hHrXwImI",
  ],
} as const;
export type Move = keyof typeof moves;
export const ids = Object.keys(moves) as Move[];
export const timed = (id: Move) =>
  ["march", "walk", "cool", "calf", "arm", "shoulder"].includes(id);
export const video = (id: Move) => "https://www.youtube.com/watch?v=" + moves[id][4];
export function fromNotes(notes: string) {
  const urls = new Set(notes.match(/https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}(?![\w-])/g));
  const list = ids.filter((k) => urls.has(video(k)));
  return list.sort((a, b) => notes.indexOf(video(a)) - notes.indexOf(video(b)));
}
export function instructions(list: Move[], sets: number, reps: number) {
  return list
    .map(
      (k) =>
        moves[k][0] +
        " · " +
        (timed(k)
          ? k === "walk"
            ? "10 min"
            : k === "march"
              ? "3 min"
              : "2 min"
          : sets + " × " + reps) +
        "\n" +
        video(k)
    )
    .join("\n");
}
export function suggest(
  goal: "strength" | "mobility" | "walk",
  band: boolean,
  floor: boolean,
  seated: boolean
) {
  if (seated) return ["shoulder", "knee", ...(band ? ["press" as const] : []), "arm"] as Move[];
  if (goal === "walk") return ["march", "walk", "calf", "cool"] as Move[];
  if (goal === "mobility") return ["march", "shoulder", "arm", "calf", "cool"] as Move[];
  return [
    "march",
    "chair",
    ...(band ? ["row"] : []),
    "wall",
    ...(floor ? ["bridge"] : []),
    "cool",
  ] as Move[];
}
export const logSchema = z
  .object({
    requestId: z.string().uuid(),
    effort: z.enum(["easy", "manageable", "hard"]),
    entries: z
      .array(
        z
          .object({
            move: z.enum(ids as [Move, ...Move[]]),
            values: z.array(z.number().int().positive().max(180)).min(1).max(10),
          })
          .strict()
      )
      .min(1)
      .max(ids.length),
  })
  .strict()
  .refine((x) => new Set(x.entries.map((e) => e.move)).size === x.entries.length);
export function advice(effort?: string) {
  return effort === "hard"
    ? "Consider rest or a shorter session with lighter resistance."
    : effort === "easy"
      ? "If comfortable, try one extra rep or a slightly longer walk. Change one thing at a time."
      : "Keep a comfortable pace. Repeat before increasing difficulty.";
}

export const asksForWorkout = (message: string) =>
  /^(?:\/workout|(?:show me |open |what(?:'s| is) )?(?:my |today's |my morning )?workout(?: videos?| demonstrations?| for today| today)?)[?!\.]*$/i.test(
    message.trim()
  );
export function workoutReply(items: { description?: string | null }[]) {
  const list = [...new Set(items.flatMap((i) => fromNotes(i.description || "")))];
  return list.length
    ? [
        "From today's saved schedule. Follow your calendar dose. Optional examples are not extra sets.",
        ...list.map((k) => moves[k][0] + " — " + moves[k][2] + ". " + video(k)),
        "Open Workouts on your dashboard for the timer and private log.",
      ].join("\n")
    : "No matching video guide found for today in the saved schedule. Open Workouts on your dashboard to choose a practice.";
}
