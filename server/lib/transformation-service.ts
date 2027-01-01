import {
  JOURNEY_LENGTH, journeyView, lessonText,
  type JourneyCommand, type JourneyStatus, type JourneyView,
} from "../../shared/transformation";

export interface JourneyRecord {
  status: JourneyStatus;
  completedDays: number;
  view?: JourneyView;
}
export interface JourneyStore {
  read(userId: string): Promise<JourneyRecord | null>;
  start(userId: string): Promise<void>;
  setStatus(userId: string, from: JourneyStatus, to: JourneyStatus): Promise<void>;
  complete(userId: string, day: number): Promise<void>;
}

const viewOf=(record:JourneyRecord)=>record.view??journeyView(record.status,record.completedDays);

export async function executeJourneyCommand(
  store: JourneyStore, userId: string, command: JourneyCommand,
): Promise<{ response: string; journey: JourneyView | null; actionsTaken: string[] }> {
  let record = await store.read(userId);
  const before = record;
  let response: string;
  const actionsTaken: string[] = [];

  if (!record && command.kind !== "start") {
    return { response: 'You haven\'t started the 90-day journey yet. If you\'re ready, say "Start my 90-day transformation." We can still learn together without starting it.', journey: null, actionsTaken };
  }
  if (command.kind === "start") {
    await store.start(userId);
    record = await store.read(userId);
    if (!record) throw new Error("Journey could not be verified after starting");
    if (!before) actionsTaken.push("Started your 90-day transformation");
    response = !before ? "Your journey is ready.\n\n" + lessonText(viewOf(record))
      : "You already have a journey. Your progress is safe.";
  } else if (command.kind === "pause" || command.kind === "resume") {
    const target = command.kind === "pause" ? "paused" : "active";
    const from = target === "paused" ? "active" : "paused";
    if (record!.status === from) {
      await store.setStatus(userId, from, target);
      record = await store.read(userId);
      if (!record) throw new Error("Journey could not be verified");
      if (record.status === target) actionsTaken.push(target === "paused" ? "Paused your journey" : "Resumed your journey");
    }
    response = record!.status === "completed" ? "Your 90 days are complete; we can continue learning and maintaining your system."
      : record!.status === "paused" ? "Your journey is paused. Your progress stays here until you're ready to resume."
      : "Your journey is active. We'll continue from where you left off.";
  } else if (command.kind === "complete") {
    const day = command.day;
    if (!Number.isInteger(day) || day < 1 || day > JOURNEY_LENGTH) {
      response = "Choose a valid journey day from 1 to 90.";
    } else if (record!.view?.personalized ? record!.view.personalized.reported[day]==="completed" : day <= record!.completedDays) {
      response = `Day ${day} is already recorded as complete. Nothing was duplicated.`;
    } else if (record!.status !== "active") {
      response = "Your journey is not active. Resume it before recording another day.";
    } else if (!record!.view?.personalized && day !== record!.completedDays + 1) {
      response = `Your next lesson is day ${record!.completedDays + 1}. I won't skip days or mark them complete for you.`;
    } else {
      await store.complete(userId, day);
      record = await store.read(userId);
      if (!record) throw new Error("Journey could not be verified after completion");
      if (record.view?.personalized ? record.view.personalized.reported[day]==="completed" : record.completedDays >= day) {
        actionsTaken.push(`Recorded day ${day} as complete`);
        response = record.status === "completed" ? "All 90 lessons are recorded complete. We'll carry what works into everyday maintenance, without needing a new streak."
          : record.view?.personalized ? `Day ${day} is recorded. ${record.completedDays} of 90 explicitly complete; follow your personalized schedule without catch-up pressure.` : `Day ${day} is recorded. Take a breath; day ${record.completedDays + 1} is ready whenever you are.`;
      } else {
        response = "I couldn't verify that completion. Your progress has not been reported as changed.";
      }
    }
  } else if (command.kind === "complete-unspecified") {
    response = record!.status === "completed" ? "Your 90 days are already complete."
      : `To record the right lesson, please say "I completed day ${record!.view?.lesson?.day??record!.completedDays + 1}" if you've done the practice. This avoids marking another day by accident.`;
  } else if (command.kind === "lesson") {
    response = record!.status === "paused" ? 'Your journey is paused. Say "Resume my journey" when you\'re ready. We can still learn about anything now.'
      : lessonText(viewOf(record!));
  } else {
    response = `You've completed ${record!.completedDays} of 90 days. Your journey is ${record!.status}.`;
  }
  return { response, journey: viewOf(record!), actionsTaken };
}
