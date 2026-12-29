import { agendaPlan, planSchema } from "@shared/together";
import { TogetherButton } from "@/components/together";

export function CalendarTogetherButton({ event, onOpen }: {
  event: { title: string; description?: string | null };
  onOpen?: () => void;
}) {
  if (!event.description?.trim()) return null;
  const plan = planSchema.safeParse(agendaPlan(event));
  return plan.success ? (
    <TogetherButton label="Do this with DW" plan={plan.data} onOpen={onOpen} />
  ) : null;
}
