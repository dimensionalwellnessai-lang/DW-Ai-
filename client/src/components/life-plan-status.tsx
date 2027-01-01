import { WeekGoalActions } from "@/features/lake/GoalAction";
import { WorkoutWeek } from "@/features/lake/WorkoutRecords";
import { calendarEventHref } from "@/lib/calendar-view";
import { calendarDate } from "@/lib/calendar-activity";
import { JourneyLink } from "@/lib/journey-navigation";
import { ChevronRight } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useExecutionSummary, useOperatingCycle } from "@/hooks/use-life-projections";
import { Button } from "@/components/ui/button";
import type { CycleSnapshot } from "@shared/operating-cycle";
import { guidedCalendarStatusLabels } from "@shared/guided-calendar-outcome";

/** Same read-side data powers home operating cycle and Master Life Plan. */
export function PlanWeekStatus({ review = false, summary = false }: { review?: boolean; summary?: boolean }) {
  const { user } = useAuth();
  const q = useOperatingCycle(user?.id);
  const week = q.data?.week;
  return <section className="space-y-2 border-b border-border/60 pb-2" data-testid={review?"master-plan-week-review":"master-plan-week"}>
    <h3 className="font-medium text-sm">{review?"Recorded outcomes this week":"Your saved week"}</h3>
    {q.isError && <div className="flex items-center justify-between gap-2"><p role="status" className="text-xs text-muted-foreground">{week ? "Couldn’t refresh. Showing your last loaded records." : "Weekly records unavailable."}</p><Button size="sm" variant="ghost" onClick={()=>q.refetch()}>Retry</Button></div>}
    {week ? <WeekDetails week={week} review={review} summary={summary} /> : q.isPending && <p role="status" className="text-xs text-muted-foreground">{q.fetchStatus === "paused" ? "Reconnect to open your saved week." : "Loading your saved week…"}</p>}
    {!summary && <JourneyLink href="/calendar?view=week" className="inline-flex items-center gap-1 text-sm text-primary min-h-11">Open this week in Calendar <ChevronRight className="w-4 h-4" aria-hidden="true"/></JourneyLink>}
  </section>;
}
function WeekDetails({week,review,summary}:{week:CycleSnapshot["week"];review:boolean;summary:boolean}) {
  const items = week.milestones.filter(m=>review?m.state==="completed":m.state!=="completed");
  const counts = (review ? [
    ["Habit-days recorded", week.habitDaysLogged],
    ["Milestones completed", week.milestonesCompleted],
    ["Scheduled tasks marked done", week.scheduledTasksMarkedDone],
  ] as const : [
    ["Scheduled activities", week.scheduledOccurrences],
    ["Milestones due", week.milestonesDue],
    ["Overdue milestones", week.milestonesOverdue],
  ] as const).filter(([, count]) => count > 0);
  const milestones = items.slice(0, summary ? 3 : 5);
  return <>
    <p className="text-xs text-muted-foreground">{week.startDate} – {week.endDate} · local week</p>
    <WeekGoalActions start={week.startDate} end={week.endDate} review={review}/>
    {week.scheduleUncertain && <p role="status" className="text-xs">Some schedule sources are incomplete or stale. Free time is unconfirmed.</p>}
    {review && <>{!!week.guidedCalendarReports?.length && <GuidedCalendarWeek reports={week.guidedCalendarReports} />}
      <WorkoutWeek start={week.startDate} end={week.endDate} reports={week.guidedCalendarReports??[]} /></>}
    {milestones.length > 0 && <ul className="divide-y divide-border/60">{milestones.map(m => <li key={m.id}>
      <JourneyLink href={`/plans/${encodeURIComponent(m.projectId)}?` + new URLSearchParams({ view: "milestones", milestone: m.id })} className="flex items-center justify-between gap-3 py-3 text-sm">
        <span className="size-1.5 shrink-0 rounded-full bg-primary/70" aria-hidden="true" />
        <span className="min-w-0 flex-1 break-words"><span className="block font-medium">{m.title}</span><span className="block text-xs text-muted-foreground">{m.project} · {m.state === "completed" ? "Recorded complete" : m.state === "overdue" ? "Overdue" : "Due this week"}</span></span><ChevronRight className="size-4 shrink-0" aria-hidden="true" />
      </JourneyLink>
    </li>)}</ul>}
    {!counts.length && !review && <p className="text-sm text-muted-foreground">No activities or milestones are scheduled for this week.</p>}
    {(counts.length > 0 || review) && <details className="space-y-2 text-sm">
      <summary className="cursor-pointer py-2 text-muted-foreground">{review ? "Completion details" : "Schedule summary"}</summary>
      {counts.length === 0 ? <p className="text-xs text-muted-foreground">No habit-days, milestones or completed scheduled tasks were recorded for this week.</p> : <dl className="divide-y divide-border/45 text-sm">
      {counts.map(([name, value]) => <div key={name} className="flex items-center justify-between gap-3 py-2">
        <dt className="text-muted-foreground">{name}</dt><dd className="font-medium tabular-nums">{value}</dd>
      </div>)}
      </dl>}
      {review && <p className="text-xs text-muted-foreground">Habit days and milestones have dated records. Scheduled tasks show their current saved status. Their completion date is unknown.</p>}
    </details>}
    {(!summary || items.length > milestones.length) && <JourneyLink href="/plans" className="block py-2 text-sm text-primary underline">All plans and milestones</JourneyLink>}
  </>;
}
function GuidedCalendarWeek({ reports }: { reports: CycleSnapshot["week"]["guidedCalendarReports"] }) {
  return <div className="space-y-2 border-t border-border pt-3" data-testid="guided-calendar-week">
    <h4 className="font-medium text-sm">Activities with DW</h4>
    {!reports.length ? <p className="text-xs text-muted-foreground">No guided calendar outcomes reported this week.</p> :
      <ul className="divide-y divide-border">
        {reports.map(report => <li key={report.occurrenceKey} className="space-y-1 py-2 text-sm">
          {report.calendarAvailable ? <JourneyLink className="break-words font-medium text-primary underline" href={calendarEventHref(
            report.eventId, calendarDate(report.occurrenceStart ?? "") ?? undefined, "week", report.occurrenceStart, report.calendarTimezone ?? undefined,
          )}>{report.title}</JourneyLink>
            : <span className="break-words font-medium">{report.title}</span>}
          <p className="text-xs text-muted-foreground">{guidedCalendarStatusLabels[report.status]} · {report.localDate}</p>
        </li>)}
      </ul>}
  </div>;
}

/** Separate work owned by DW from commitments owned by the user. */
export function DWWorkStatus({ compact = false }: { compact?: boolean }) {
  const { user } = useAuth();
  const q = useExecutionSummary(user?.id);
  const s = !q.isError && !q.data?.unknown ? q.data : undefined;
  return <section className="rounded-xl border bg-card p-4 space-y-2" data-testid="dw-work-status">
    <h3 className="font-medium text-sm">DW’s work</h3>
    {!s ? <p role="status" className="text-xs text-muted-foreground">{q.isPending?"Checking saved assignments…":"Assignment status unavailable."}</p> :
      <dl className="grid grid-cols-2 gap-2 text-xs">
        {([
          ["Awaiting approval",s.awaitingApproval],["Queued / running",s.queued+s.running],
          ["Verified today",s.verifiedToday],["Needs review",s.needsReview],
          ["Blocked / cancellation pending",s.blocked+s.cancelPending],["Needs revision",s.needsRevision],
        ] as const).filter(([_,n],i)=>!compact||n>0||i===2).map(([label,n])=><div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="text-lg font-semibold">{n}</dd></div>)}
      </dl>}
    <JourneyLink href="/my-plan?view=assignments" className="inline-flex items-center gap-1 text-sm text-primary min-h-11">Review assignments & approvals <ChevronRight className="w-4 h-4" aria-hidden="true"/></JourneyLink>
    {!s&&!q.isPending&&<Button size="sm" variant="ghost" onClick={()=>q.refetch()}>Retry</Button>}
  </section>;
}
