import type { LearningPreferences } from "@shared/learning-preferences";

export function learningRequest(preferences: LearningPreferences) {
  const format = {
    anything: "", read: "Use readable written steps.", watch: "Use a visual breakdown when possible.",
    listen: "Use short lines that are easy to listen to.", chat: "Help me think it through in conversation.",
    try: "Give me something I can practice.",
  }[preferences.format];
  const pace = {
    flexible: "", "one-step": "Give me one step at a time.",
    steady: "Break it into steps I can take at a steady pace.", quick: "Start with a quick first action.",
  }[preferences.pace];
  const depth = {
    flexible: "", overview: "Start with a short overview.", detailed: "Include the reason behind each step.",
  }[preferences.depth];
  return [format, pace, depth].filter(Boolean).join(" ");
}
