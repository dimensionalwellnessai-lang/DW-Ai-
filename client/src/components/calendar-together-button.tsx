import { useQuery } from "@tanstack/react-query";
import { agendaPlan, cue, planSchema, type Activity } from "@shared/together";
import { guidedCalendarSource } from "@shared/guided-calendar-outcome";
import type { CalendarEvent, Exercise } from "@shared/schema";
import { TogetherButton } from "@/components/together";
import { apiRequest } from "@/lib/queryClient";

const kinds: Record<string, Activity> = {
  workout: "workout", meal: "cook", meal_prep: "cook", meditation: "pray",
  learning: "study", wake_up: "ready", wind_down: "ready",
};

export function exerciseCue(exercise: Pick<Exercise, "title" | "sets" | "reps" | "duration" | "instructions" | "notes" | "equipment">) {
  const dose = [exercise.sets ? exercise.sets + " sets" : "", exercise.reps ? exercise.reps + " reps" : "", exercise.duration].filter(Boolean).join(" · ");
  const equipment = exercise.equipment?.length ? "Equipment: " + exercise.equipment.join(", ") : "";
  return [exercise.title, dose, equipment, ...exercise.instructions ?? [], exercise.notes].filter(Boolean).join(". ");
}

export function CalendarTogetherButton({ event, onOpen }: {
  event: Pick<CalendarEvent, "id" | "title" | "startTime"> & Partial<Pick<CalendarEvent, "description" | "isRecurring" | "linkedType" | "linkedId" | "linkedMeta" | "eventType">>;
  onOpen?: () => void;
}) {
  const eventType = event.linkedType && event.linkedType !== "none" ? event.linkedType : event.eventType;
  const meta = event.linkedMeta as { guidedSteps?: unknown } | null | undefined;
  const steps = Array.isArray(meta?.guidedSteps)
    ? meta.guidedSteps.filter((step): step is string => typeof step === "string" && Boolean(step.trim()))
    : [];
  const lookupWorkout = eventType === "workout" && !!event.linkedId && !steps.length;
  const exercises = useQuery<Exercise[]>({
    queryKey: ["/api/workout-plans", event.linkedId, "exercises"],
    enabled: lookupWorkout,
    retry: false,
    queryFn: async () => (await apiRequest("GET", "/api/workout-plans/" + encodeURIComponent(event.linkedId!) + "/exercises")).json(),
  });
  if (lookupWorkout && exercises.isPending) return <p role="status" className="text-xs">Loading workout steps…</p>;
  if (lookupWorkout && (!exercises.data?.length || exercises.isError)) {
    return <p role="status" className="text-xs">This linked workout’s exercises could not be loaded. Open the saved workout before starting.</p>;
  }
  const savedSteps = lookupWorkout ? exercises.data!.map(exerciseCue) : steps;
  if (!savedSteps.length && !event.description?.trim()) return null;
  const agenda = agendaPlan(event);
  const kind = agenda.kind === "custom" ? kinds[eventType ?? ""] ?? agenda.kind : agenda.kind;
  const plan = planSchema.safeParse({
    ...agenda,
    kind,
    steps: savedSteps.length ? savedSteps.map(step => cue(step)) : agenda.steps,
    calendarSource: guidedCalendarSource(event),
  });
  return plan.success
    ? <TogetherButton label="Do this with DW" plan={plan.data} onOpen={onOpen} />
    : <p role="status" className="text-xs">Shorten the event instructions before opening them in DW.</p>;
}
