import { useQuery } from "@tanstack/react-query";
import { parseGuidedInstructions, planSchema, scheduledActivityKind, scheduledAgendaPlan } from "@shared/together";
import { guidedCalendarKey, guidedCalendarSource, type GuidedCalendarSource } from "@shared/guided-calendar-outcome";
import type { CalendarEvent, Exercise } from "@shared/schema";
import { TogetherButton } from "@/components/together";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useTogetherProjection } from "@/hooks/use-life-projections";

export function exerciseCue(exercise: Pick<Exercise, "title" | "sets" | "reps" | "duration" | "instructions" | "notes" | "equipment">) {
  const dose = [exercise.sets ? exercise.sets + " sets" : "", exercise.reps ? exercise.reps + " reps" : "", exercise.duration].filter(Boolean).join(" · ");
  const equipment = exercise.equipment?.length ? "Equipment: " + exercise.equipment.join(", ") : "";
  return [exercise.title, dose, equipment, ...exercise.instructions ?? [], exercise.notes].filter(Boolean).join(". ");
}

type GuidedEvent = Pick<CalendarEvent, "id" | "title" | "startTime"> &
  Partial<Pick<CalendarEvent, "description" | "isRecurring" | "linkedType" | "linkedId" | "linkedMeta" | "eventType">> &
  { calendarSource?: GuidedCalendarSource };

export function useCalendarGuidedPlan(event?: GuidedEvent, calendarSource?: GuidedCalendarSource) {
  const ownerId = useAuth().user?.id;
  const supplied = calendarSource ?? event?.calendarSource;
  const source = event && (supplied ? (supplied.eventId === event.id ? supplied : undefined) : guidedCalendarSource(event));
  const session = useTogetherProjection(source ? ownerId : undefined);
  const prior = !session.isError ? session.data?.session?.plan : undefined;
  const savedPlan = source && prior?.calendarSource && guidedCalendarKey(source) === guidedCalendarKey(prior.calendarSource) ? prior : undefined;
  const kind = scheduledActivityKind(event?.linkedType) ?? scheduledActivityKind(event?.eventType);
  const meta = event?.linkedMeta as { guidedSteps?: unknown } | null | undefined;
  const steps = Array.isArray(meta?.guidedSteps)
    ? meta.guidedSteps.filter((step): step is string => typeof step === "string" && Boolean(step.trim()))
    : [];
  const explicitSteps = parseGuidedInstructions(steps.join("\n"), event?.title).steps.length > 0;
  const linkedId = event?.linkedId;
  const lookupWorkout = !!ownerId && !savedPlan && kind === "workout" && !!linkedId && !explicitSteps;
  const exercises = useQuery<Exercise[]>({
    queryKey: ["/api/workout-plans", linkedId, "exercises", ownerId],
    enabled: lookupWorkout,
    retry: false,
    queryFn: async () => (await apiRequest("GET", "/api/workout-plans/" + encodeURIComponent(linkedId!) + "/exercises")).json(),
  });
  if (!ownerId || !event) return {};
  if (!source) return { message: "This occurrence needs a valid date before it can be guided." };
  if (lookupWorkout && exercises.isPending) return {
    message: exercises.fetchStatus === "paused" ? "Reconnect to load the saved workout steps." : "Loading workout steps…",
  };
  if (lookupWorkout && (!exercises.data?.length || exercises.isError)) {
    return exercises.isError
      ? { message: "Couldn’t load the linked workout steps.", retry: exercises.refetch }
      : { message: "The linked workout has no saved steps." };
  }
  const savedSteps = lookupWorkout ? exercises.data!.map(exerciseCue) : explicitSteps ? steps : [];
  const agenda = savedPlan ? { ...savedPlan, title: event.title, calendarSource: source } : scheduledAgendaPlan({
    title: event.title,
    description: savedSteps.length ? savedSteps.join("\n") : event.description,
    calendarSource: source,
  }, kind);
  if (!agenda) return { message: event.description?.trim() || steps.length ? "Add activity instructions to use this event as a guided session." : undefined };
  const attachedResources = parseGuidedInstructions(event.description ?? "").resources ?? [];
  const resources = [...new Map([...(agenda.resources ?? []), ...attachedResources].map(item => [item.href, item])).values()];
  const plan = planSchema.safeParse({ ...agenda, ...(resources.length ? { resources } : {}) });
  return plan.success ? { plan: plan.data } : { message: "Shorten the event instructions before opening them in DW." };
}

export function CalendarTogetherButton({ event, calendarSource, onOpen }: {
  event: GuidedEvent; calendarSource?: GuidedCalendarSource; onOpen?: () => void;
}) {
  const { plan, message, retry } = useCalendarGuidedPlan(event, calendarSource);
  if (plan) return <TogetherButton label="Do this with DW" plan={plan} onOpen={onOpen} />;
  return message ? <p role="status" className="text-xs">{message} {retry && <button type="button" className="min-h-11 underline" onClick={() => void retry()}>Retry workout steps</button>}</p> : null;
}
