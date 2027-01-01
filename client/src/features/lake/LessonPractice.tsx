import { useState } from "react";
import { useDevice } from "./data";
import { ReadAloud } from "./Scene";
import { homeChatIntentHref } from "@/features/home/home-chat-intent";
import { useJourneyNavigation } from "@/lib/journey-navigation";
import { useAuth } from "@/hooks/use-auth";
import type { JourneyLesson } from "@shared/transformation";
import { calendarLocalDate } from "@/lib/calendar-view";

const pace = ["Walk me through it", "I know the basics", "Give me a challenge"] as const;
type Level = (typeof pace)[number];
type Try = { level: Level; note: string; date: string; phase: "practice" | "reflect" };
const examples: Partial<Record<number, string>> = {
  1: "On a busy morning, putting my keys by the door helps. Checking messages before I get ready slows me down.",
  2: "Instead of “be more confident,” try “ask a question in a meeting.” What would someone see you doing?",
  3: "You might value rest and still feel expected to answer work messages at night. Where do your priorities differ?",
  4: "Count practice sessions you chose to start. Whether you get the promotion is partly outside your control.",
  5: "Working late could affect dinner plans. Which two parts of your own day tend to change together?",
  6: "If a habit worked on a quiet day, what would make it possible on a busy one?",
};
export function LessonPractice({ lesson }: { lesson: JourneyLesson }) {
  const { user } = useAuth(),
    nav = useJourneyNavigation();
  const today = calendarLocalDate(new Date());
  const [draft, set, failed] = useDevice<Try>("practice-lesson-" + lesson.day, {
    level: pace[0],
    note: "",
    date: "",
    phase: "practice",
  });
  const [show, open] = useState(!!draft.date);
  const reflecting = draft.phase === "reflect";
  const focus = reflecting ? lesson.reflection : lesson.practice;
  const preface =
    draft.level === pace[0]
      ? lesson.concept
      : draft.level === pace[2]
        ? "Choose a harder situation. How would you apply the idea there?"
        : "Start with a situation you know.";
  const example = draft.level === pace[0] && examples[lesson.day];
  const update = (change: Partial<Try>) => set({ ...draft, ...change, date: today });
  if (!show)
    return (
      <button className="text-primary min-h-11" onClick={() => open(true)}>
        Practice here ›
      </button>
    );
  return (
    <section className="dw-plan-step" aria-label="Lesson practice">
      {draft.date && draft.date !== today && (
        <p role="status">
          You left off here on {draft.date}. Take your time. No days were marked complete.
        </p>
      )}
      <label>
        How much help today?
        <select value={draft.level} onChange={(e) => update({ level: e.target.value as Level })}>
          {pace.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      <p>{preface}</p>
      {example && <p className="border-l pl-3 text-sm">Example · {example}</p>}
      <strong>{focus}</strong>
      <ReadAloud
        key={focus + draft.level}
        label="Hear this step"
        text={[preface, example, focus].filter(Boolean).join(" ")}
      />
      <label>
        My notes
        <textarea
          value={draft.note}
          maxLength={1800}
          onChange={(e) => update({ note: e.target.value })}
        />
      </label>
      <small>
        {failed
          ? "Device storage unavailable. Keep this open."
          : "Notes stay in this browser. Only sharing a draft puts them into chat."}
      </small>
      <button onClick={() => update({ phase: reflecting ? "practice" : "reflect" })}>
        {reflecting ? "Return to practice" : "Reflect on what happened"}
      </button>
      <button
        onClick={() =>
          nav.open(
            homeChatIntentHref(
              user?.id,
              [lesson.title, draft.level, focus, draft.note].filter(Boolean).join("\n")
            )
          )
        }
      >
        Review a chat draft ›
      </button>
      <small>When you’ve done the practice, tell DW “I completed day {lesson.day}”.</small>
      <button
        onClick={() => {
          set({ level: pace[0], note: "", date: "", phase: "practice" });
          open(false);
        }}
      >
        Clear this draft
      </button>
    </section>
  );
}
