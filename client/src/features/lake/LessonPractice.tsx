import { practiceExample } from "./practice-examples";
import { useState, useRef } from "react";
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
  const [confirmClear, askClear] = useState(false);
  const openButton = useRef<HTMLButtonElement>(null);
  const prompt = useRef<HTMLElement>(null);
  const help = useRef<HTMLSelectElement>(null);
  const reflecting = draft.phase === "reflect";
  const focus = reflecting ? lesson.reflection : lesson.practice;
  const preface =
    draft.level === pace[0]
      ? lesson.concept
      : draft.level === pace[2]
        ? "Choose a harder situation. How would you apply the idea there?"
        : "Start with a situation you know.";
  const example = !reflecting && draft.level === pace[0] && practiceExample(lesson);
  const update = (change: Partial<Try>) => set({ ...draft, ...change, date: today });
  if (!show)
    return (
      <button ref={openButton} className="text-primary min-h-11" onClick={() => {
        open(true);
        requestAnimationFrame(() => help.current?.focus());
      }}>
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
        <select ref={help} value={draft.level} onChange={(e) => update({ level: e.target.value as Level })}>
          {pace.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      <p>{preface}</p>
      {example && <p className="border-l pl-3 text-sm">Example · {example}</p>}
      <strong tabIndex={-1} ref={prompt}>{focus}</strong>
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
          onChange={(e) => { askClear(false); update({ note: e.target.value }); }}
        />
      </label>
      <small>
        {failed
          ? "Device storage unavailable. Keep this open."
          : "Notes stay in this browser. Only sharing a draft puts them into chat."}
      </small>
      <button onClick={() => {
        update({ phase: reflecting ? "practice" : "reflect" });
        requestAnimationFrame(() => prompt.current?.focus());
      }}>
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
      {confirmClear && <p role="alert">Clear these notes and your place in this lesson?</p>}
      <button
        onClick={() => {
          if (draft.note && !confirmClear) { askClear(true); return; }
          askClear(false);
          set({ level: pace[0], note: "", date: "", phase: "practice" });
          open(false);
          requestAnimationFrame(() => openButton.current?.focus());
        }}
      >
        {confirmClear ? "Yes, clear draft" : "Clear this draft"}
      </button>
      {confirmClear && <button onClick={() => askClear(false)}>Keep draft</button>}
    </section>
  );
}
