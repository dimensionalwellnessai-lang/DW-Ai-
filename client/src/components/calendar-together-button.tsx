import { agendaPlan, planSchema } from "@shared/together";
import { guidedCalendarSource } from "@shared/guided-calendar-outcome";
import { TogetherButton } from "@/components/together";

export function CalendarTogetherButton({ event, onOpen }: {
  event: { id: string; title: string; description?: string | null; startTime: string; isRecurring?: boolean | null };
  onOpen?: () => void;
}) {
  if (!event.description?.trim()) return null;
  const calendarSource = guidedCalendarSource(event);
  const plan = planSchema.safeParse({ ...agendaPlan(event), calendarSource });
  return plan.success ? (
    <TogetherButton label="Do this with DW" plan={plan.data} onOpen={onOpen} />
  ) : null;
}
