import { useAuth } from "@/hooks/use-auth";
import { useScheduleAgenda, useTogetherProjection } from "@/hooks/use-life-projections";
import { calendarAgendaItemHref, calendarLocalDate } from "@/lib/calendar-view";
import { JourneyLink } from "@/lib/journey-navigation";
import { openTogether } from "@/lib/together";
import { useSessions } from "./data";
import { guidedActivityFinished } from "@shared/together";
import type { WorkoutSession } from "@shared/schema";

type Logged = { title: string; reps?: number; seconds?: number; load?: number; unit: string };
export function workoutDetails(row: WorkoutSession) {
  const metadata = row.metadata as {
    occurrenceKey?: string;
    loggedSets?: Logged[];
    lakeSets?: unknown[];
  } | null;
  const sets = Array.isArray(metadata?.loggedSets)
    ? metadata.loggedSets.filter(
        (set) =>
          set &&
          typeof set.title === "string" &&
          typeof set.unit === "string" &&
          (typeof set.reps === "number" || typeof set.seconds === "number")
      )
    : [];
  const count = sets.length || (Array.isArray(metadata?.lakeSets) ? metadata.lakeSets.length : 0);
  return {
    sets,
    key: metadata?.occurrenceKey,
    label: count ? count + " " + (count === 1 ? "set" : "sets") + " logged" : "Completed",
  };
}
export function loggedTime(seconds: number) {
  if (!seconds) return "—";
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return [minutes && minutes + " min", remainder && remainder + " s"].filter(Boolean).join(" ");
}

export const workoutDate = (row: WorkoutSession) => new Date(row.completedAt ?? row.startedAt!);
function Receipt({ row }: { row: WorkoutSession }) {
  return (
    <JourneyLink
      data-testid="workout-receipt"
      className="grid py-2 gap-1 break-words text-primary"
      href={"/wellness/history?record=" + encodeURIComponent(row.id)}
    >
      <span>{row.title}</span>
      <small>
        {workoutDate(row).toLocaleDateString()} · {workoutDetails(row).label} ›
      </small>
    </JourneyLink>
  );
}
export function WorkoutWeek({
  start,
  end,
  reports,
}: {
  start: string;
  end: string;
  reports: { occurrenceKey: string }[];
}) {
  const query = useSessions();
  if (query.isError)
    return <button onClick={() => query.refetch()}>Workout history unavailable · Retry</button>;
  const rows = query.rows.filter((row) => {
    const date = calendarLocalDate(workoutDate(row));
    return (
      row.status === "completed" &&
      date >= start &&
      date <= end &&
      !reports.some((report) => report.occurrenceKey === workoutDetails(row).key)
    );
  });
  return rows.length ? (
    <section aria-label="Other workouts this week">
      <h4>Workouts</h4>
      {rows.map((row) => (
        <Receipt key={row.id} row={row} />
      ))}
    </section>
  ) : null;
}

export function WorkoutFocus({ compact = false }: { compact?: boolean }) {
  const owner = useAuth().user?.id;
  const today = useScheduleAgenda(owner, calendarLocalDate(new Date()));
  const history = useSessions(),
    workspace = useTogetherProjection(owner);
  const active = workspace.data?.session;
  const upcoming = today.data?.items.find(
    (i) =>
      !i.completed &&
      !i.taskCompleted &&
      Date.parse(i.end) > Date.now() &&
      (i.eventType === "workout" || /workout|training|gym|strength/i.test(i.title))
  );
  const link = upcoming && calendarAgendaItemHref(upcoming);
  const last = history.rows
    .filter((row) => row.status === "completed")
    .sort((a, b) => +workoutDate(b) - +workoutDate(a))[0];
  const pending =
    active?.plan.kind === "workout" &&
    !active.workoutReceipt &&
    (!guidedActivityFinished(active) || (!active.plan.calendarSource && active.logKey));
  if (!pending && !link && !last && compact) return null;
  return (
    <section className="dw-work-focus" aria-label="Workout progress">
      {pending && active ? (
        <>
          <small>In progress · {active.workoutSets?.length ?? 0} sets logged</small>
          <h2>{active.plan.title}</h2>
          <p>{active.plan.steps[active.index]?.text ?? "Review your session before saving."}</p>
          <button className="dw-go" onClick={() => openTogether({ plan: active.plan })}>
            Resume with DW
          </button>
        </>
      ) : link && upcoming ? (
        <>
          <small>
            Today ·{" "}
            {new Date(upcoming.start).toLocaleTimeString([], {
              hour: "numeric",
              minute: "2-digit",
            })}
          </small>
          <h2>{upcoming.title}</h2>
          <JourneyLink href={link}>Open scheduled workout ›</JourneyLink>
        </>
      ) : last ? (
        <>
          <small>Last workout</small>
          <Receipt row={last} />
        </>
      ) : (
        <>
          <h2>Choose your next session</h2>
          <JourneyLink href="/wellness/workouts">Build a guided workout ›</JourneyLink>
        </>
      )}
      {!compact && (
        <div className="flex flex-wrap gap-4">
          {(!!pending || !!link || !!last) && (
            <JourneyLink href="/wellness/workouts">Build a guided workout</JourneyLink>
          )}
          <JourneyLink href="/wellness/machine">Use a machine</JourneyLink>
          <JourneyLink href="/wellness/history">History</JourneyLink>
        </div>
      )}
      {owner && (history.isError || workspace.isError || today.isError) && (
        <button
          onClick={() => {
            void history.refetch();
            void workspace.refetch();
            void today.refetch();
          }}
        >
          Saved progress unavailable · Retry
        </button>
      )}
    </section>
  );
}
