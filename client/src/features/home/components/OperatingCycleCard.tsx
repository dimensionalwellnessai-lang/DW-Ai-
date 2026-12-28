import {JourneyPanel} from "@/components/journey";
import { ProactiveCheckins } from "./ProactiveCheckins";
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { CalendarClock, Check, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest, parseApiError, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import type { CycleSnapshot, CycleSource, ScheduleRequest } from "@shared/operating-cycle";

function localDateTime(ms: number) {
  const d = new Date(ms);
  return new Date(ms - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function ActionApproval({
  source,
  timezone,
  capacity,
  onClose,
}: {
  source: CycleSource;
  timezone: string;
  capacity: string | null;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(source.proposal);
  const [instructions, setInstructions] = useState(source.instructions);
  const [start, setStart] = useState(() =>
    localDateTime(Math.ceil((Date.now() + 15 * 60000) / 900000) * 900000)
  );
  const [duration, setDuration] = useState(capacity === "only small steps" ? "10" : "25");
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [formError, setFormError] = useState("");
  const schedule = useMutation({
    mutationFn: async (body: ScheduleRequest) =>
      (await apiRequest("POST", "/api/operating-cycle/actions", body)).json(),
    onSuccess: async () => {
      await refreshCycle();
      onClose();
    },
  });
  const delegate = useMutation({
    mutationFn: async (body: ScheduleRequest) => (await apiRequest("POST","/api/execution/jobs",{
      requestId:body.requestId,spec:{provider:"dw_local",operation:"schedule_action",title:body.title,brief:body.instructions,schedule:body,priority:"normal",dependsOn:[]}
    })).json(),
    onSuccess:async()=>{await queryClient.invalidateQueries({queryKey:["/api/execution"]});}
  });
  function edit(setter: (x: string) => void, value: string) {
    setter(value);
    setRequestId(crypto.randomUUID());
    setFormError("");
    schedule.reset();
    delegate.reset();
  }
  return (
    <form
      className="space-y-3 rounded-xl border border-border p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (schedule.isPending || delegate.isPending || delegate.isSuccess) return;
        const time = new Date(start).getTime(),
          minutes = Number(duration);
        if (
          !title.trim() ||
          !instructions.trim() ||
          !Number.isFinite(time) ||
          time < Date.now() ||
          !Number.isInteger(minutes) ||
          minutes < 5 ||
          minutes > 240
        ) {
          setFormError(
            "Choose a future time, an action, instructions and a duration of 5–240 minutes."
          );
          return;
        }
        setFormError("");
        const submitter=(e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement|null;
        const submit=submitter?.value==="delegate"?delegate:schedule;
        submit.mutate({
          kind: source.kind,
          id: source.id,
          requestId,
          title: title.trim(),
          instructions: instructions.trim(),
          start: new Date(time).toISOString(),
          end: new Date(time + minutes * 60000).toISOString(),
          timezone,
        });
      }}
    >
      <p className="text-sm font-medium">Review and schedule</p>
      <label className="block text-xs text-muted-foreground">
        Action
        <Input
          required
          maxLength={200}
          value={title}
          disabled={schedule.isPending||delegate.isPending||delegate.isSuccess}
          onChange={(e) => edit(setTitle, e.target.value)}
          className="mt-1"
        />
      </label>
      <label className="block text-xs text-muted-foreground">
        What to do
        <textarea
          required
          maxLength={3000}
          value={instructions}
          disabled={schedule.isPending||delegate.isPending||delegate.isSuccess}
          onChange={(e) => edit(setInstructions, e.target.value)}
          className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm text-foreground"
          rows={4}
        />
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_100px] gap-2">
        <label className="block text-xs text-muted-foreground">
          Start time ({timezone})
          <Input
            required
            type="datetime-local"
            value={start}
            disabled={schedule.isPending||delegate.isPending||delegate.isSuccess}
            onChange={(e) => edit(setStart, e.target.value)}
            className="mt-1"
          />
        </label>
        <label className="block text-xs text-muted-foreground">
          Minutes
          <Input
            required
            type="number"
            min={5}
            max={240}
            value={duration}
            disabled={schedule.isPending||delegate.isPending||delegate.isSuccess}
            onChange={(e) => edit(setDuration, e.target.value)}
            className="mt-1"
          />
        </label>
      </div>
      <p className="text-xs text-muted-foreground">
        Approval creates one task and a linked calendar event. DW checks the saved in-app schedule;
        external commitments may not be included.
      </p>
      {(formError || schedule.isError || delegate.isError) && (
        <p role="alert" className="text-sm text-destructive">
          {formError || parseApiError(schedule.error??delegate.error)}
        </p>
      )}
      {delegate.isSuccess&&<p role="status" className="text-xs">Proposal saved, not booked. <Link href="/my-plan?view=assignments" className="underline">Review and approve in DW assignments.</Link></p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={schedule.isPending||delegate.isPending||delegate.isSuccess}>
          {schedule.isPending ? "Scheduling…" : "Approve & schedule"}
        </Button>
        <Button type="submit" size="sm" variant="outline" value="delegate" disabled={schedule.isPending||delegate.isPending||delegate.isSuccess}>
          {delegate.isPending?"Saving proposal…":"Delegate to DW"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onClose}
          disabled={schedule.isPending||delegate.isPending}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

async function refreshCycle() {
  await Promise.all(
    ["/api/operating-cycle", "/api/operating-cycle/proactive", "/api/tasks", "/api/calendar", "/api/today"].map((key) =>
      queryClient.invalidateQueries({ queryKey: [key] })
    )
  );
}

export function OperatingCycleCard({mode="all"}:{mode?:"all"|"routines"}={}) {
  const { user } = useAuth();
  return user ? <UserOperatingCycleCard key={user.id} userId={user.id} mode={mode} /> : null;
}

function UserOperatingCycleCard({ userId,mode }: { userId: string;mode:"all"|"routines" }) {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const cycle = useQuery<CycleSnapshot>({
    queryKey: ["/api/operating-cycle", userId, timezone],
    queryFn: async () =>
      (
        await apiRequest("GET", `/api/operating-cycle?timezone=${encodeURIComponent(timezone)}`)
      ).json(),
    refetchInterval: 60000,
    refetchOnWindowFocus: true,
    retry: false,
    staleTime: 0,
  });
  const [selection, setSelection] = useState("");
  const [approvedSource, setApprovedSource] = useState<CycleSource | null>(null);
  const complete = useMutation({
    mutationFn: async (taskId: string) =>
      apiRequest("PATCH", `/api/tasks/${encodeURIComponent(taskId)}`, {
        isCompleted: true,
        status: "done",
      }),
    onSuccess: refreshCycle,
  });
  const data = cycle.data;
  const sourceKey = (s: CycleSource) => `${s.kind}:${s.id}`;
  const eligible = data?.sources.filter((s) => s.state !== "in_progress") ?? [];
  const selected = eligible.find((s) => sourceKey(s) === selection) ?? data?.next ?? null;
  const time = (iso: string) =>
    new Date(iso).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
      timeZone: timezone,
    });
  return (
    <section
      className="rounded-2xl border border-border bg-card p-4 space-y-4"
      aria-label="Your daily operating cycle"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold flex gap-2 items-center">
          <CalendarClock className="h-5 w-5 text-primary" />
          {mode==="routines"?"Your saved maintenance":"Your life headquarters"}
        </h2>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Refresh headquarters"
          onClick={() => { void cycle.refetch(); void queryClient.invalidateQueries({queryKey:["/api/operating-cycle/proactive",userId]}); }}
          disabled={cycle.isFetching}
        >
          <RefreshCw className={`h-4 w-4 ${cycle.isFetching ? "animate-spin" : ""}`} />
        </Button>
      </div>
      {mode==="all"&&<><JourneyPanel compact/>
      <ProactiveCheckins userId={userId} timezone={timezone} /></>}
      {cycle.isPending && (
        <p className="text-sm text-muted-foreground">
          Preparing your day from your saved life system…
        </p>
      )}
      {cycle.isError && (
        <div role="alert" className="space-y-2">
          <p className="text-sm text-destructive">
            Couldn’t refresh your headquarters. {parseApiError(cycle.error)}
          </p>
          <Button size="sm" variant="outline" onClick={() => void cycle.refetch()}>
            Try again
          </Button>
        </div>
      )}
      {data && (
        <>
          {mode==="all"&&data.direction && (
            <div>
              <p className="text-xs text-muted-foreground">Your saved direction</p>
              <p className="text-sm">{data.direction}</p>
            </div>
          )}
          {mode==="all"&&data.capacity && data.capacity !== "unclear" && (
            <p className="text-xs text-muted-foreground">
              Saved pace: {data.capacity}. You can choose a different pace today.
            </p>
          )}
          {mode==="all"&&!data.direction && !data.sources.length && (
            <div className="space-y-2">
              <p className="text-sm">
                Start wherever you are. Tell DW what matters to you, or add a goal when you’re
                ready.
              </p>
              <div className="flex flex-wrap gap-2">
                <Link href="/voice-onboarding" className="text-sm text-primary underline">
                  Build my life system
                </Link>
                <Link href="/talk" className="text-sm text-primary underline">
                  Talk with DW
                </Link>
                <Link href="/goals" className="text-sm text-primary underline">
                  Add a goal
                </Link>
              </div>
            </div>
          )}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-medium">{mode==="routines"?"Today’s saved routine blocks":"Today’s agenda"}</h3>
              <Link href="/calendar" className="text-xs text-primary underline">
                Calendar
              </Link>
            </div>
            {data.agenda.filter(item=>mode==="all"||item.kind==="routine").length === 0 && (
              <p className="text-sm text-muted-foreground">
                {mode==="routines"?"No in-app routine blocks today. Check the unified schedule for imported routine instructions.":"Nothing scheduled in your in-app calendar today."}
              </p>
            )}
            {data.agenda.filter(item=>mode==="all"||item.kind==="routine").map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-3 border-b border-border/60 pb-2 last:border-0"
              >
                <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap pt-1">
                  {item.allDay?"All day":time(item.start)}
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-sm ${item.completed ? "line-through text-muted-foreground" : ""}`}
                  >
                    {item.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {item.allDay?"All-day commitment · ":"Until "+time(item.end)+" · "}
                    {item.external ? "External calendar (read-only)" : item.kind === "routine" ? "Routine" : item.taskId ? "Task" : "Calendar"}
                  </p>
                </div>
                {item.completed ? (
                  <Check className="h-4 w-4 text-primary" aria-label="Completed" />
                ) : item.taskId ? (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={complete.isPending || !data || cycle.isError}
                    onClick={() => complete.mutate(item.taskId!)}
                    aria-label={`Complete ${item.title}`}
                  >
                    Done
                  </Button>
                ) : null}
              </div>
            ))}
            {complete.isError && (
              <p role="alert" className="text-sm text-destructive">
                {parseApiError(complete.error)}
              </p>
            )}
            {data.externalCalendar&&<p className="text-xs text-muted-foreground">External calendar snapshot: {new Date(data.externalCalendar.capturedAt).toLocaleString()}. {data.externalCalendar.stale?"Refresh before scheduling.":data.externalCalendar.live?"Last complete read; changes after that time are not yet known.":"Imported read-only snapshot; live changes are not verified."} {data.externalCalendar.assistantOnly} assistant-only operations kept out of your agenda.</p>}
            {data.scheduleWarnings.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Some schedule entries need review before DW can check a new time.
              </p>
            )}
            {data.unscheduledTasks.length > 0 && (
              <Link href="/tasks" className="block text-xs text-primary underline">
                {data.unscheduledTasks.length} unfinished unscheduled{" "}
                {data.unscheduledTasks.length === 1 ? "task" : "tasks"}
              </Link>
            )}
          </div>
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-medium">Maintain what matters</h3>
              <Link href="/habits" className="text-xs text-primary underline">
                Habits
              </Link>
            </div>
            {data.maintenance.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Add a habit or routine you want to sustain.
              </p>
            ) : (
              data.maintenance.map((h) => (
                <div key={h.id} className="flex items-center justify-between gap-2 text-sm">
                  <span>
                    {h.title} <span className="text-xs text-muted-foreground">· {h.frequency}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {h.loggedToday ? "Logged today" : "Not logged today"}
                  </span>
                </div>
              ))
            )}
          </div>
          {mode==="all"&&<div className="space-y-2">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-medium">Your next step toward change</h3>
              <Link href="/my-life" className="text-xs text-primary underline">
                Life system
              </Link>
            </div>
            {eligible.length > 0 && (
              <label className="block text-xs text-muted-foreground">
                Choose a saved priority
                <select
                  value={selected ? sourceKey(selected) : ""}
                  disabled={!!approvedSource || cycle.isError}
                  onChange={(e) => {
                    setSelection(e.target.value);
                    setApprovedSource(null);
                  }}
                  className="mt-1 w-full border border-input rounded-md bg-background p-2 text-sm text-foreground"
                >
                  {eligible.map((s) => (
                    <option key={sourceKey(s)} value={sourceKey(s)}>
                      {s.title} (
                      {s.kind === "insight"
                        ? "reflection"
                        : s.kind === "life_project"
                          ? "life project"
                          : s.kind}
                      )
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selected && (
              <>
                <p className="text-sm font-medium">{selected.proposal}</p>
                <p className="text-xs text-muted-foreground">{selected.instructions}</p>
                {!approvedSource && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={cycle.isError}
                    onClick={() => setApprovedSource(selected)}
                  >
                    Review next action
                  </Button>
                )}
              </>
            )}
            {!selected && data.sources.some((s) => s.state === "in_progress") && (
              <p className="text-sm">
                You have work in progress. Review your existing{" "}
                <Link href="/tasks" className="text-primary underline">
                  tasks
                </Link>{" "}
                before adding more.
              </p>
            )}
            {approvedSource && (
              <ActionApproval
                key={sourceKey(approvedSource)}
                source={approvedSource}
                timezone={timezone}
                capacity={data.capacity}
                onClose={() => setApprovedSource(null)}
              />
            )}
            {data.followup && (
              <div className="rounded-lg bg-muted/40 p-2">
                <p className="text-xs text-muted-foreground">Saved follow-up</p>
                <p className="text-sm">{data.followup.prompt}</p>
                <Link href="/talk" className="text-xs text-primary underline">
                  Reflect with DW
                </Link>
              </div>
            )}
          </div>}
          <p className="text-xs text-muted-foreground">
            {data.preparation.detail} Updated {time(data.generatedAt)}.
          </p>
        </>
      )}
    </section>
  );
}
