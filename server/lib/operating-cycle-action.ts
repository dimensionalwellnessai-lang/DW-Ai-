import { createHash } from "node:crypto";
import { z } from "zod";
import {
  activeSources,
  agendaFor,
  isTimezone,
  type CycleInput,
  type ScheduleRequest,
} from "@shared/operating-cycle";
import type { InsertTask, InsertCalendarEvent } from "@shared/schema";

export const scheduleRequestSchema = z
  .object({
    kind: z.enum(["goal", "project", "life_project", "insight"]),
    id: z.string().min(1).max(200),
    requestId: z.string().uuid(),
    title: z.string().trim().min(1).max(200),
    instructions: z.string().trim().min(1).max(3000),
    start: z.string().datetime({ offset: true }),
    end: z.string().datetime({ offset: true }),
    timezone: z.string().min(1).max(80).refine(isTimezone, "Invalid time zone"),
  })
  .strict();

export class CycleError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

export function actionIds(userId: string, requestId: string) {
  const hash = createHash("sha256")
    .update(JSON.stringify([userId, requestId]))
    .digest("hex");
  return { taskId: `cycle-task-${hash}`, eventId: `cycle-event-${hash}` };
}

/** Validate against the actual saved state under the repository's user lock.
 * No writes or generated claims; the caller atomically persists both records.
 */
export function planAction(
  input: CycleInput,
  userId: string,
  request: ScheduleRequest,
  now: number
):
  | { replay: true; taskId: string; eventId: string }
  | {
      replay: false;
      taskId: string;
      eventId: string;
      task: InsertTask;
      event: InsertCalendarEvent;
    } {
  const { taskId, eventId } = actionIds(userId, request.requestId);
  const task = input.tasks.find((t) => t.id === taskId);
  const event = input.events.find((e) => e.id === eventId);
  const signature = createHash("sha256")
    .update(
      JSON.stringify([
        request.kind,
        request.id,
        request.title,
        request.instructions,
        request.start,
        request.end,
        request.timezone,
      ])
    )
    .digest("hex");
  if (task || event) {
    const meta = (event?.linkedMeta as { operatingCycle?: { signature?: string } } | null)
      ?.operatingCycle;
    if (task && event && event.linkedId === taskId && meta?.signature === signature)
      return { replay: true, taskId, eventId };
    throw new CycleError(
      409,
      "This approval was already used or its records changed. Refresh before scheduling."
    );
  }
  const start = Date.parse(request.start),
    end = Date.parse(request.end);
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < now ||
    start > now + 90 * 86400000 ||
    end - start < 5 * 60000 ||
    end - start > 240 * 60000
  )
    throw new CycleError(
      400,
      "Choose a future time within 90 days and a duration of 5–240 minutes."
    );
  const source = activeSources(input).find((s) => s.kind === request.kind && s.id === request.id);
  if (!source) throw new CycleError(404, "That saved source is no longer available.");
  if (source.state === "in_progress")
    throw new CycleError(409, "This source already has unfinished tasks. Review those first.");
  const availability = agendaFor(input, start, end, request.timezone);
  if (availability.uncertain.length)
    throw new CycleError(
      409,
      "Some existing schedule entries could not be checked. Review your calendar first."
    );
  if (availability.items.some(item => item.start < item.end))
    throw new CycleError(409, "That time overlaps your existing schedule. Choose another time.");
  const scheduledStart = new Date(start).toISOString(),
    scheduledEnd = new Date(end).toISOString();
  const projectId = request.kind === "project" ? request.id : undefined;
  const goalId = request.kind === "goal" ? request.id : undefined;
  return {
    replay: false,
    taskId,
    eventId,
    task: {
      userId,
      title: request.title,
      description: request.instructions,
      status: "todo",
      isCompleted: false,
      scheduledStart,
      scheduledEnd,
      projectId,
      goalId,
    },
    event: {
      userId,
      title: request.title,
      description: request.instructions,
      startTime: scheduledStart,
      endTime: scheduledEnd,
      eventType: "task",
      isRecurring: false,
      projectId,
      linkedType: "task",
      linkedId: taskId,
      linkedRoute: "/tasks",
      linkedMeta: {
        operatingCycle: {
          kind: request.kind,
          id: request.id,
          requestId: request.requestId,
          signature,
        },
      },
    },
  };
}
