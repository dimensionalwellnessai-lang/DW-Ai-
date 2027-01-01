import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useDevice, useRecords } from "./data";
import { useAuth } from "@/hooks/use-auth";
import type { Task } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { calendarLocalDate } from "@/lib/calendar-view";
import { JourneyLink } from "@/lib/journey-navigation";
import { useOperatingCycle } from "@/hooks/use-life-projections";

export function GoalAction({ id, area }: { id: string; area?: string }) {
  const { user } = useAuth();
  const tasks = useRecords<Task>("/api/tasks");
  const client = useQueryClient();
  const cycle = useOperatingCycle(user?.id);
  const [editing, edit] = useState(false);
  const [draft, setDraft, failed] = useDevice("goal-step-" + id, { title: "", due: "", key: "" });
  const linked = tasks.rows.filter((t) => t.goalId === id);
  const save = useMutation({
    retry: false,
    networkMode: "always",
    mutationFn: async () => {
      if (!navigator.onLine || !user || !draft.key) throw Error();
      const record = await (
        await apiRequest("POST", "/api/tasks", {
          goalId: id,
          expectedOwner: user.id,
          title: draft.title.trim(),
          dueDate: draft.due,
          requestId: draft.key,
          dimensionTags: area ? [area] : [],
        })
      ).json();
      if (record.userId !== user.id || record.goalId !== id) throw Error();
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["/api/tasks"] });
      setDraft({ title: "", due: "", key: "" });
      edit(false);
    },
  });
  if (!user) return null;
  const week = cycle.data?.week;
  return (
    <section className="dw-plan-step" aria-label="Goal actions">
      {linked.map((t) => (
        <JourneyLink key={t.id} href={"/tasks?selected=" + encodeURIComponent(t.id)}>
          {t.title} · {t.isCompleted ? "Done" : t.dueDate || "Open"} ›
        </JourneyLink>
      ))}
      {tasks.isError ? (
        <button onClick={() => tasks.refetch()}>Retry loading steps</button>
      ) : editing ? (
        <fieldset className="grid gap-2" disabled={save.isPending}>
          <label>
            One step toward this goal
            <textarea
              maxLength={200}
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </label>
          <label>
            Due on
            <input
              className="block bg-transparent py-2"
              type="date"
              value={draft.due}
              onChange={(e) => setDraft({ ...draft, due: e.target.value })}
            />
          </label>
          <small>
            {week && draft.due >= week.startDate && draft.due <= week.endDate
              ? "This week in Master Life Plan."
              : "Shown in the week it’s due."}{" "}
            No time is booked.
          </small>
          {failed && <p role="alert">Can’t keep the draft on this device.</p>}
          {save.isError && <p role="alert">Couldn’t confirm. Reconnect and retry this step.</p>}
          <div className="flex gap-5">
            <button
              disabled={!draft.title.trim() || !draft.due || failed}
              onClick={() => save.mutate()}
            >
              Save to my week
            </button>
            <button
              onClick={() => {
                setDraft({ title: "", due: "", key: "" });
                edit(false);
                save.reset();
              }}
            >
              Cancel
            </button>
          </div>
        </fieldset>
      ) : (
        <button
          className="text-left"
          onClick={() => {
            if (!draft.key)
              setDraft({ title: "", due: calendarLocalDate(new Date()), key: crypto.randomUUID() });
            edit(true);
          }}
        >
          {draft.key ? "Resume step" : "+ Plan a step"}
        </button>
      )}
      {!!linked.length && <JourneyLink href="/my-life?view=plan">See my week ›</JourneyLink>}
    </section>
  );
}
export function WeekGoalActions({
  start,
  end,
  review,
}: {
  start: string;
  end: string;
  review: boolean;
}) {
  const tasks = useRecords<Task>("/api/tasks");
  const linked = tasks.rows
    .filter((t) => t.goalId && t.dueDate && t.dueDate >= start && t.dueDate <= end)
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!));
  if (tasks.isError || tasks.fetchStatus === "paused")
    return <button onClick={() => tasks.refetch()}>Goal steps unavailable · Retry</button>;
  if (!linked.length) return null;
  return (
    <div className="dw-plan-step" data-testid="weekly-goal-steps">
      <strong>
        Goal steps due this week · {linked.filter((t) => t.isCompleted).length} of {linked.length}{" "}
        done
      </strong>
      {linked.map((t) => (
        <JourneyLink key={t.id} href={"/tasks?selected=" + encodeURIComponent(t.id)}>
          {t.title} ›
          <small className="block">
            {t.isCompleted ? "Marked done" : review ? "Still open" : "Open"} · due {t.dueDate}
          </small>
        </JourneyLink>
      ))}
      {review && <JourneyLink href="/goals">Reflect on my goals ›</JourneyLink>}
    </div>
  );
}
