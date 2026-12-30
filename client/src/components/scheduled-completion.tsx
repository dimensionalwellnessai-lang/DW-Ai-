import { useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { CycleAgendaItem } from "@shared/operating-cycle";
import { isTerminal, occurrenceKey, type TransitionRecord } from "@shared/transitions";

type Action = { kind: "task"; id: string; completed: boolean }
  | { kind: "routine"; key: string; revision: number; timezone: string };

function failureText(error: Error) {
  const code = /^([45]\d\d):/.exec(error.message)?.[1];
  if (code === "401") return "Sign in again to update this activity.";
  if (code === "404" || code === "409") return "This activity changed. Check the schedule before trying again.";
  if (error.message === "offline") return "Reconnect to save completion.";
  return "Completion couldn’t be confirmed. Check the schedule and try again.";
}

export function ScheduledCompletion({ item, timezone }: { item: CycleAgendaItem; timezone: string }) {
  const { user } = useAuth();
  if (!user || item.external) return null;
  const routine = item.kind === "routine" && !item.calendarSource && item.scheduleBlockId ? item.routineTransition : undefined;
  const linked = item.kind === "event" && !!item.calendarSource && typeof item.taskCompleted === "boolean";
  const taskId = item.kind === "task" || linked ? item.taskId : undefined;
  if (taskId) return <CompletionControl key={user.id + ":task:" + taskId} owner={user.id} taskLabel={item.kind === "event" ? "linked task" : "task"}
    action={{ kind: "task", id: taskId, completed: (linked ? item.taskCompleted : item.completed) !== true }} />;
  if (!routine || !item.scheduleBlockId) return null;
  if (isTerminal(routine.status)) return <p role="status" className="text-sm text-muted-foreground">
    {routine.status === "completed" ? "Routine completed" : routine.status === "partial" ? "Partial routine progress recorded"
      : routine.status === "skipped" ? "Routine skipped" : "Rest recorded for this routine"}
  </p>;
  const key = occurrenceKey("routine", item.scheduleBlockId, item.start, item.end);
  return <CompletionControl key={user.id + ":" + key} owner={user.id} action={{ kind: "routine", key, revision: routine.revision, timezone }} />;
}

function CompletionControl({ owner, action, taskLabel = "task" }: { owner: string; action: Action; taskLabel?: string }) {
  const { toast } = useToast();
  const cache = useQueryClient();
  const inFlight = useRef(false);
  const readBack = async () => {
    await Promise.all([
      cache.invalidateQueries({ queryKey: ["/api/operating-cycle", "agenda", owner] }, { cancelRefetch: false }),
      cache.invalidateQueries({ queryKey: ["/api/transitions", owner] }, { cancelRefetch: false }),
      ...(action.kind === "task" ? [cache.invalidateQueries({ queryKey: ["/api/tasks"] }, { cancelRefetch: false })] : []),
    ]);
  };
  const mutation = useMutation({
    retry: false,
    networkMode: "always",
    mutationFn: async (requested: Action) => {
      if (!navigator.onLine) throw new Error("offline");
      if (requested.kind === "task") {
        const response = await apiRequest("PATCH", "/api/tasks/" + encodeURIComponent(requested.id), {
          isCompleted: requested.completed, status: requested.completed ? "done" : "todo",
        });
        const saved = await response.json() as { id?: string; userId?: string; isCompleted?: boolean } | null;
        if (saved?.id !== requested.id || saved.userId !== owner || saved.isCompleted !== requested.completed) throw new Error("unconfirmed");
      } else {
        const response = await apiRequest("POST", "/api/transitions/action", {
          key: requested.key, revision: requested.revision, action: "complete", routineTimezone: requested.timezone,
        });
        const { record } = await response.json() as { record?: TransitionRecord };
        if (record?.key !== requested.key || record.status !== "completed" || record.revision <= requested.revision) throw new Error("unconfirmed");
      }
    },
    onSuccess: async (_, requested) => {
      await readBack();
      toast({ title: requested.kind === "routine" ? "Routine completed" : requested.completed ? "Task completed" : "Task reopened" });
    },
    onError: async error => {
      if (error.message !== "offline") await readBack();
    },
    onSettled: () => { inFlight.current = false; },
  });
  const label = action.kind === "routine" ? "Mark routine complete" : action.completed ? "Mark " + taskLabel + " complete" : "Reopen " + taskLabel;
  const Icon = action.kind === "task" && !action.completed ? RotateCcw : Check;
  return (
    <div className="space-y-1" data-testid="scheduled-completion">
      <Button type="button" variant="outline" className="min-h-11" disabled={mutation.isPending} onClick={() => {
        if (inFlight.current) return;
        inFlight.current = true;
        mutation.mutate(action);
      }}>
        <Icon className="size-4" aria-hidden="true" />{mutation.isPending ? "Saving…" : label}
      </Button>
      {mutation.isError && <p role="alert" className="text-xs text-muted-foreground">{failureText(mutation.error)}</p>}
    </div>
  );
}
