import { supportCues, supportPreferenceSchema } from "@shared/recovery";
import { useState, useEffect, useRef } from "react";
import { useLocation, useSearch } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, parseApiError } from "@/lib/queryClient";
import { guidedCalendarStatusLabels, type GuidedCalendarStatus } from "@shared/guided-calendar-outcome";
import { togetherEvent, openTogether } from "@/lib/together";
import {
  activities,
  kinds,
  starter,
  planSchema,
  scheduledActivityKind,
  scheduledAgendaPlan,
  scheduledSourceForAgendaItem,
  parseGuidedInstructions,
  isSameGuidedActivity,
  isScheduledPlan,
  begin,
  change,
  left,
  feedback,
  cue,
  type Session,
  type RecordState,
  type Plan,
  type Activity,
  type Launch,
} from "@shared/together";
import { video, moves, timed, ids, logSchema } from "@shared/guided-workout";
import { localDate } from "@shared/life-os";
import type { CycleAgendaItem } from "@shared/operating-cycle";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Button } from "./ui/button";
import { LocalControls } from "./together-media";

const path = "/api/life-os/together";
export function TogetherButton({
  kind,
  plan,
  label = "Do it with DW",
  onOpen,
}: Launch & { label?: string; onOpen?: () => void }) {
  const { user } = useAuth();
  return user ? (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={(e) => {
        e.stopPropagation();
        onOpen?.();
        openTogether({ kind, plan });
      }}
    >
      {label}
    </Button>
  ) : null;
}
const contexts: Record<string, Activity> = {
  "/meal-prep": "cook",
  "/cook-session": "cook",
  "/spiritual": "pray",
  "/finances": "budget",
  "/journal": "reflect",
  "/workout": "workout",
  "/projects": "create",
  "/shopping-list": "shop",
  "/routines": "ready",
};
export function TogetherHost({ owner }: { owner: string }) {
  const [route] = useLocation(),
    search = useSearch();
  const [launch, set] = useState<Launch | null>(null);
  useEffect(() => {
    const view = new URLSearchParams(search).get("view");
    function receive(e: Event) {
      e.preventDefault();
      const d = (e as CustomEvent<Launch>).detail;
      set({
        kind:
          d.kind ??
          d.plan?.kind ??
          (view === "movement" ? "workout" : view === "learning" ? "study" : contexts[route]),
        plan: d.plan,
      });
    }
    window.addEventListener(togetherEvent, receive);
    return () => window.removeEventListener(togetherEvent, receive);
  }, [route, search]);
  return launch ? <Workspace owner={owner} initial={launch} close={() => set(null)} /> : null;
}
function Workspace({
  owner,
  initial,
  close,
}: {
  owner: string;
  initial: Launch;
  close: () => void;
}) {
  const support = useQuery({
    queryKey: ["/api/recovery/support", owner],
    queryFn: async () =>
      supportPreferenceSchema.parse(
        await (await apiRequest("GET", "/api/recovery/support")).json()
      ),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const [draft, D] = useState<Plan | null>(
    initial.plan ?? (initial.kind ? starter(initial.kind) : null)
  );
  const [editing, edit] = useState(false);
  const [reviewOther, setReviewOther] = useState(false);
  const [error, E] = useState("");
  const [stale, conflict] = useState(false);
  const lock = useRef(false);
  const client = useQueryClient();
  const key = [path, owner];
  const q = useQuery<RecordState>({
    queryKey: key,
    queryFn: async () => (await apiRequest("GET", path)).json(),
    retry: false,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    gcTime: 0,
  });
  const s = q.data?.session;
  const offline = q.fetchStatus === "paused";
  const scheduled = isScheduledPlan(draft) ? draft : isScheduledPlan(initial.plan) ? initial.plan : null;
  const contextLabel = scheduled?.calendarSource ? "From your calendar"
    : scheduled?.scheduledSource?.kind === "routine" ? "A scheduled routine"
      : "A scheduled task";
  const matchingScheduled = scheduled && s && isSameGuidedActivity(s.plan, scheduled);
  const requestedActivity = initial.plan && draft && s && !isSameGuidedActivity(s.plan, draft)
    ? draft
    : null;
  const m = useMutation({
    mutationFn: async ({ record }: { record: RecordState; exit: boolean }) =>
      (await apiRequest("PUT", path, record)).json() as Promise<RecordState>,
    onSuccess: (next, { exit }) => {
      client.setQueryData(key, next);
      edit(false);
      if (editing || !s) D(null);
      if (scheduled && next.session && isSameGuidedActivity(next.session.plan, scheduled)) setReviewOther(false);
      if (exit) close();
    },
    onError: () => {
      conflict(true);
      E("Save unconfirmed. Reload your saved session before continuing.");
    },
    onSettled: () => {
      lock.current = false;
    },
  });
  function save(session: Session | null, exit = false) {
    if (!q.data || q.isFetching || offline || stale || lock.current) return;
    lock.current = true;
    E("");
    m.mutate({ record: { revision: q.data.revision, session }, exit });
  }
  const converse=useMutation({
    mutationFn:async({message,allowModel}:{message:string;allowModel:boolean})=>
      (await(await apiRequest("POST",path+"/conversation",{revision:q.data!.revision,message,allowModel})).json()) as RecordState&{reply:{text:string;source:"local"|"provider"}},
    onSuccess:next=>{client.setQueryData(key,{revision:next.revision,session:next.session});},
    onError:()=>{conflict(true);E("Conversation not saved or session changed. Reload before continuing.");},
    onSettled:()=>{lock.current=false;},
  });
  function ask(message:string,allowModel:boolean){
    if(!q.data||q.isFetching||offline||stale||lock.current)return;
    lock.current=true;converse.mutate({message,allowModel});
  }
  const report = useMutation({
    mutationFn: async ({ revision, status }: { revision: number; status: GuidedCalendarStatus }) =>
      (await apiRequest("POST", path + "/calendar-outcome", { revision, status })).json() as Promise<RecordState>,
    onSuccess: (next, { status }) => {
      client.setQueryData(key, next);
      if (status === "continue_later") close();
    },
    onError: error => { conflict(true); E(parseApiError(error)); },
    onSettled: () => { lock.current = false; },
  });
  function saveCalendarOutcome(status: GuidedCalendarStatus) {
    if (!q.data || q.isFetching || offline || stale || lock.current) return;
    lock.current = true;
    E("");
    report.mutate({ revision: q.data.revision, status });
  }
  function dismiss() {
    if (lock.current) return;
    if (s?.deadline && (!scheduled || matchingScheduled || reviewOther) && !offline && !stale && !q.isFetching) {
      save(change(s, "pause", Date.now()), true);
      return;
    }
    close();
  }
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) dismiss();
      }}
    >
      <DialogContent>
        <DialogHeader className="pr-8 text-left">
          <DialogTitle>Do it with DW</DialogTitle>
          <DialogDescription>
            {scheduled ? contextLabel : "One step at a time. Your saved session is private to this account."}
          </DialogDescription>
        </DialogHeader>
        {!scheduled && support.data && (
          <p className="text-xs text-muted-foreground">{supportCues[support.data.cue]}</p>
        )}
        {q.isError || stale ? (
          <div>
            {scheduled && <h3 className="mb-2 text-lg font-semibold break-words">{scheduled.title}</h3>}
            <p role="alert">{error || "Could not read this session."}</p>
            <Button
              onClick={() => {
                conflict(false);
                E("");
                void q.refetch();
              }}
            >
              Reload saved session
            </Button>
          </div>
        ) : scheduled ? (
          <>
            {s && !q.isFetching && (matchingScheduled || reviewOther) ? (
              <>
                {reviewOther && !matchingScheduled && <Button variant="ghost" className="w-fit min-h-11" onClick={() => setReviewOther(false)}>Back to {scheduled.title}</Button>}
                {offline && <p role="status" className="text-xs text-muted-foreground">Reconnect before changing your saved progress.</p>}
                <Runner
                  key={s.logKey ?? s.plan.title}
                  s={s}
                  displayTitle={matchingScheduled ? scheduled.title : undefined}
                  busy={offline || m.isPending || converse.isPending || report.isPending}
                  reportOutcome={saveCalendarOutcome}
                  ask={ask}
                  save={save}
                  swap={() => setReviewOther(false)}
                />
              </>
            ) : (
              <ScheduledSetup
                plan={scheduled}
                loading={q.isPending || q.isFetching}
                saved={q.isFetching || matchingScheduled ? null : s}
                busy={m.isPending || !q.data}
                offline={offline}
                reviewSaved={() => setReviewOther(true)}
                back={isScheduledPlan(initial.plan) ? undefined : () => D(null)}
                start={plan => save(begin(plan))}
              />
            )}
          </>
        ) : q.isFetching || (offline && !q.data) ? (
          <p role="status">{offline ? "Reconnect to open your saved session." : "Opening your session…"}</p>
        ) : s && !editing ? (
          <>
            {requestedActivity && (
              <div className="space-y-2 rounded-lg border p-3">
                <p className="text-sm break-words">
                  You opened {requestedActivity.title}. Your saved session is ready to continue below.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={m.isPending || converse.isPending || report.isPending || Boolean(s.deadline)}
                  onClick={() => edit(true)}
                >
                  Prepare requested activity
                </Button>
                {s.deadline && <p className="text-xs">Pause your current timer to switch activities.</p>}
              </div>
            )}
            <Runner
              key={s.plan.title}
              s={s}
              busy={offline || m.isPending || converse.isPending || report.isPending}
              reportOutcome={saveCalendarOutcome}
              ask={ask}
              save={save}
              swap={() => {
                if (!s.deadline) edit(true);
              }}
            />
          </>
        ) : (
          <Setup
            owner={owner}
            draft={draft}
            choose={D}
            busy={offline || m.isPending}
            replace={!!s}
            cancel={() => edit(false)}
            start={(plan) => save(begin(plan))}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ActivityResources({ resources }: { resources: Plan["resources"] }) {
  if (!resources?.length) return null;
  return (
    <details className="rounded-lg border px-3" data-testid="scheduled-guided-resources">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">Resources</summary>
      <ul className="pb-2">
        {resources.map(resource => (
          <li key={resource.href}>
            <a href={resource.href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center break-all text-sm text-primary underline">
              {resource.label}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

function ScheduledSetup({ plan, saved, loading, offline, busy, start, reviewSaved, back }: {
  plan: Plan;
  saved?: Session | null;
  loading: boolean;
  offline: boolean;
  busy: boolean;
  start: (plan: Plan) => void;
  reviewSaved: () => void;
  back?: () => void;
}) {
  const originalSteps = plan.steps.map(step => step.text).join("\n");
  const [title, setTitle] = useState(plan.title);
  const [instructions, setInstructions] = useState(originalSteps);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const edited = instructions === originalSteps ? null : parseGuidedInstructions(instructions, title);
  const resources = [...new Map([...(plan.resources ?? []), ...(edited?.resources ?? [])].map(item => [item.href, item])).values()];
  const parsed = planSchema.safeParse({
    ...plan,
    title,
    steps: edited ? edited.steps.map((step, index) => plan.steps[index]?.text === step.text ? plan.steps[index] : step) : plan.steps,
    ...(resources.length ? { resources } : {}),
  });
  const steps = parsed.success ? parsed.data.steps : plan.steps;

  return (
    <section className="space-y-3" aria-label="Scheduled activity preview" data-testid="scheduled-guided-preview">
      <div className="space-y-1">
        <h3 className="text-xl font-semibold leading-snug break-words">{title.trim() || plan.title}</h3>
        <p className="text-xs text-muted-foreground">{steps.length === 1 ? "1 guided step" : `${steps.length} guided steps`}</p>
      </div>
      <div className="space-y-1 rounded-xl bg-muted/55 px-3 py-2">
        <p className="text-xs font-medium text-muted-foreground">First step</p>
        <p className="line-clamp-3 text-sm break-words" data-testid="scheduled-first-step">{steps[0]?.text}</p>
      </div>
      {(loading || offline) && <p role="status" className="text-xs text-muted-foreground">
        {offline ? "Reconnect to check your saved progress before starting." : "Checking your saved progress…"}
      </p>}
      {confirmReplace && saved && (
        <p role="status" className="text-sm">Starting will replace your saved session for {saved.plan.title}. Review it first to keep working there.</p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button className="min-h-11" disabled={busy || loading || offline || !parsed.success} onClick={() => {
          if (!parsed.success) return;
          if (saved && !confirmReplace) setConfirmReplace(true);
          else start(parsed.data);
        }}>
          {confirmReplace && saved ? "Replace saved session and start" : "Start this activity"}
        </Button>
        {confirmReplace && saved && <Button variant="ghost" className="min-h-11" onClick={() => setConfirmReplace(false)}>Cancel</Button>}
      </div>
      <details className="rounded-lg border px-3">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">Review steps</summary>
        <ol className="list-decimal space-y-2 pb-3 pl-5 text-sm">
          {steps.map((step, index) => <li key={index} className="break-words">{step.text}</li>)}
        </ol>
      </details>
      <ActivityResources resources={parsed.success ? parsed.data.resources : plan.resources} />
      <details className="rounded-lg border px-3">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">Edit this activity</summary>
        <div className="space-y-2 pb-3">
          <label className="block text-sm">Session name
            <input className="mt-1 w-full rounded border bg-background p-2" value={title} maxLength={300} onChange={event => setTitle(event.target.value)} />
          </label>
          <label className="block text-sm">Steps, one per line
            <textarea className="mt-1 w-full rounded border bg-background p-2" value={instructions} rows={4} maxLength={38000} onChange={event => setInstructions(event.target.value)} />
          </label>
          <p className="text-xs text-muted-foreground">Edits apply to this session. Review the timers and demonstrations on any changed steps.</p>
          {!parsed.success && <p role="alert" className="text-xs text-destructive">Enter a name and 1–100 steps. Shorten any long instructions.</p>}
        </div>
      </details>
      {saved && <Button variant="ghost" className="min-h-11" disabled={busy || loading || offline} onClick={reviewSaved}>Review another saved session</Button>}
      {back && <Button variant="ghost" className="min-h-11" disabled={busy || loading} onClick={back}>Back to activities</Button>}
    </section>
  );
}

function Setup({
  owner,
  draft,
  choose,
  start,
  busy,
  replace,
  cancel,
}: {
  owner: string;
  draft: Plan | null;
  choose: (p: Plan | null) => void;
  start: (p: Plan) => void;
  busy: boolean;
  replace: boolean;
  cancel: () => void;
}) {
  const [text, T] = useState(""),
    [title, N] = useState("");
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    date = localDate(Date.now(), zone);
  const agenda = useQuery<{ items: CycleAgendaItem[]; uncertain: string[] }>({
    queryKey: ["/api/operating-cycle", "agenda", owner, date, zone],
    queryFn: async () =>
      (
        await apiRequest(
          "GET",
          "/api/operating-cycle/agenda?" + new URLSearchParams({ date, timezone: zone })
        )
      ).json(),
    retry: false,
  });
  const entries = agenda.data?.items.flatMap(item => {
    const plan = scheduledAgendaPlan({ ...item, scheduledSource: scheduledSourceForAgendaItem(item, zone) }, scheduledActivityKind(item.eventType));
    return plan ? [{ item, plan }] : [];
  }) ?? [];
  const parsed =
    draft &&
    planSchema.safeParse({
      ...draft,
      title: title.trim() || draft.title,
      steps: text.trim()
        ? text
            .split("\n")
            .map((t) => t.trim())
            .filter(Boolean)
            .map((t) => cue(t))
        : draft.steps,
    });
  const pick = (p: Plan | null) => {
    T("");
    N("");
    choose(p);
  };
  return (
    <fieldset disabled={busy} className="space-y-3">
      {replace && (
        <Button variant="outline" onClick={cancel}>
          Return to saved session
        </Button>
      )}
      <div className="grid grid-cols-2 gap-2">
        {kinds.map((k) => (
          <Button
            key={k}
            size="sm"
            variant={draft?.kind === k ? "default" : "outline"}
            onClick={() => pick(starter(k))}
          >
            {activities[k]}
          </Button>
        ))}
      </div>
      {draft?.kind === "workout" &&
        entries
          .filter(({ plan }) => plan.kind === "workout")
          .map(({ item, plan }) => (
            <Button
              key={item.id}
              variant="outline"
              className="w-full truncate"
              onClick={() => pick(plan)}
            >
              Use today’s {item.title}
            </Button>
          ))}
      <details>
        <summary>Use today’s saved schedule</summary>
        {agenda.isError
          ? "Schedule unavailable"
          : agenda.isPending
            ? "Loading…"
            : !entries.length
              ? "No saved activities today."
              : null}
        {!!agenda.data?.uncertain.length && <p>Some schedule information needs verification.</p>}
        {entries.map(({ item, plan }) => {
          return (
            <button
              type="button"
              className="block text-left border-b py-2 w-full"
              key={item.id}
              onClick={() => pick(plan)}
            >
              {item.title}
            </button>
          );
        })}
      </details>
      {draft && (
        <>
          <input
            aria-label="Session name"
            className="w-full bg-background border p-2 rounded"
            value={title}
            placeholder={draft.title}
            onChange={(e) => N(e.target.value)}
          />
          <details open>
            <summary>Review steps</summary>
            <ol className="list-decimal pl-5 space-y-1 text-sm max-h-44 overflow-y-auto">
              {draft.steps.map((st, i) => (
                <li key={i}>
                  {st.text} {st.seconds ? format(st.seconds) : ""}
                </li>
              ))}
            </ol>
          </details>
          <textarea
            className="w-full bg-background border p-2 rounded"
            placeholder="Optional replacement steps, one per line"
            aria-label="Replacement steps"
            value={text}
            onChange={(e) => T(e.target.value)}
          />
          {text && (
            <p className="text-xs">Replacing steps removes preset timers and demonstrations.</p>
          )}
          <p className="text-xs">
            Starting saves this plan and your progress. Personal responses stay out unless you save
            a note. {replace ? "This will replace your previous session and note." : ""}
          </p>
          {parsed && !parsed.success && (
            <p role="alert">
              Shorten this plan to 100 steps or fewer and check for blank instructions.
            </p>
          )}
          <Button
            disabled={!parsed?.success}
            onClick={() => {
              if (parsed?.success) start(parsed.data);
            }}
          >
            {replace ? "Replace saved session and start" : "Start together"}
          </Button>
        </>
      )}
    </fieldset>
  );
}
function format(n: number) {
  return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
}
function Runner({
  s,
  displayTitle,
  busy,
  save,
  swap,
  ask,
  reportOutcome,
}: {
  s: Session;
  displayTitle?: string;
  busy: boolean;
  save: (s: Session | null, exit?: boolean) => void;
  swap: () => void;
  ask: (message:string,allowModel:boolean)=>void;
  reportOutcome: (outcome: GuidedCalendarStatus) => void;
}) {
  const [now, tick] = useState(Date.now),
    [message, M] = useState(""),
    [response, A] = useState(""),
    [note, N] = useState(s.note),
    [confirm, C] = useState(false),
    [auto, U] = useState(false),
    [allowModel,setAllowModel]=useState(false),
    [timerLabel,setTimerLabel]=useState(""),
    [timerMinutes,setTimerMinutes]=useState(5);
  const readiness=useQuery({queryKey:[path+"/conversation-readiness"],queryFn:async()=>(await(await apiRequest("GET",path+"/conversation-readiness")).json()) as {providerEnabled:boolean},retry:false});
  const step = s.plan.steps[s.index],
    seconds = left(s, now);
  const scheduled = isScheduledPlan(s.plan);
  const savedStep = scheduled && step ? parseGuidedInstructions(step.text) : null;
  const onlyResource = Boolean(savedStep && !savedStep.steps.length && savedStep.resources?.length);
  const stepText = onlyResource
    ? "Open this resource from your saved plan, or move on to the next step."
    : savedStep?.steps.length ? savedStep.steps.map(item => item.text).join("\n") : step?.text;
  const resources = [...new Map([...(s.plan.resources ?? []), ...(savedStep?.resources ?? [])].map(item => [item.href, item])).values()];
  useEffect(() => {
    tick(Date.now());
    if (!s.deadline&&!s.timers?.length) return;
    const i = setInterval(() => tick(Date.now()), 250);
    return () => clearInterval(i);
  }, [s.deadline,s.timers?.length]);
  useEffect(() => {
    if (!auto || busy || !step?.rest || !s.deadline || left(s, Date.now()) > 0 || document.hidden)
      return;
    save(change(s, "skip", Date.now()));
  }, [auto, seconds, busy, s.deadline]);
  const action = (a: Parameters<typeof change>[1]) => {
    A("");
    save(change(s, a, Date.now()));
  };
  function command(raw: string) {
    const text = raw
      .trim()
      .toLowerCase()
      .replace(/^dw[, ]+/, "")
      .replace(/[.!?]$/, "");
    if (busy || !step) return;
    M("");
    if (["done", "complete step", "finished"].includes(text)) return action(onlyResource ? "skip" : "done");
    if (["skip", "skip step"].includes(text)) return action("skip");
    if (text === "pause" || text === "stop") return action("pause");
    if (["resume", "start", "start timer", "ready"].includes(text) && seconds)
      return action("start");
    if (["back", "previous"].includes(text) && s.index) return action("back");
    if (text === "repeat") {
      const instruction = stepText ?? step.text;
      return A(response.startsWith("Again:") ? instruction : "Again: " + instruction);
    }
    if (["next", "what's next", "what is next"].includes(text))
      return A(
        "Up next: " +
          (s.plan.steps[s.index + 1]?.text ?? "A quick check-in.") +
          " Say done or skip to move on."
      );
    if (/^(?:i(?: am|'m| feel) (?:too )?(?:tired|overwhelmed)|(?:this|it) is too hard|(?:make|can we make) (?:it|this) easier)$/.test(text)) {
      const shorten =
        seconds > 120 && ["clean", "study", "reflect", "create"].includes(s.plan.kind);
      save(change(s, shorten ? "shorter" : "pause", Date.now()));
      return A(
        shorten
          ? "Paused. Try two minutes if you feel up to it, or skip this step."
          : "Let’s pause here. You can skip this step, stop or return later."
      );
    }
    if (/^(?:i(?: am|'m| feel) (?:dizzy|in pain)|(?:i|my [a-z]+) (?:have pain|hurts?)|this hurts|stop,? (?:pain|dizzy))$/.test(text)) {
      save(change(s, "pause", Date.now()));
      return A("Stop the activity. Take care of yourself before considering another step.");
    }
    A("");
    ask(raw.trim().replace(/^dw[, ]+/i,""),allowModel);
  }
  const prompt =
    step && s.deadline && !seconds
      ? "Time is up. Check the step before moving on."
      : response || (stepText ?? feedback(s));
  return (
    <div className="space-y-3" data-testid={scheduled ? "scheduled-guided-runner" : undefined}>
      <div>
        <h3 className="text-lg font-semibold break-words">{displayTitle ?? s.plan.title}</h3>
        <progress
          aria-label="Steps reviewed"
          className="w-full accent-primary"
          value={s.index}
          max={s.plan.steps.length}
        />
      </div>
      {step ? (
        <>
          <div className="bg-muted rounded-xl p-4 space-y-2">
            <p className="text-xs">
              Step {s.index + 1} of {s.plan.steps.length}
            </p>
            <p
              className="text-lg whitespace-pre-wrap break-words max-h-44 overflow-y-auto"
              aria-live="polite"
            >
              {stepText}
            </p>
            {step.move && (
              <a className="underline" href={video(step.move)} target="_blank" rel="noreferrer">
                Watch demonstration ↗
              </a>
            )}
            {!!(step.seconds || seconds || s.deadline) && (
              <div className="text-3xl font-semibold tabular-nums">{format(seconds)}</div>
            )}
            {!!s.deadline && !seconds && (
              <p role="status">Time is up. Check where you are before continuing.</p>
            )}
          </div>
          <fieldset disabled={busy} className="flex flex-wrap gap-2">
            {seconds > 0 && (
              <Button variant="secondary" onClick={() => action(s.deadline ? "pause" : "start")}>
                {s.deadline ? "Pause" : "Start / resume"}
              </Button>
            )}
            {step.seconds > 0 && (
              <Button variant="outline" onClick={() => action("restart")}>
                Reset timer
              </Button>
            )}
            {!scheduled && !s.deadline &&
              [30, 60, 120, 300].map((n) => (
                <Button
                  key={n}
                  variant="outline"
                  size="sm"
                  onClick={() => save({ ...s, remaining: n, deadline: Date.now() + n * 1000 })}
                >
                  {format(n)}
                </Button>
              ))}
          </fieldset>
          {s.plan.kind === "cook" && (
            <p className="text-xs">
              Use the original recipe and a kitchen timer for critical timing. Never rely on a
              browser alert for doneness.
            </p>
          )}
          {s.plan.steps.some((t) => t.rest) && (
            <label className="text-xs">
              <input type="checkbox" checked={auto} onChange={() => U(!auto)} /> Automatically move
              past timed rests only
            </label>
          )}
          <fieldset disabled={busy} className="flex gap-2 flex-wrap">
            <Button variant="outline" disabled={!s.index} onClick={() => action("back")}>
              Back
            </Button>
            <Button variant={onlyResource ? "default" : "outline"} onClick={() => action("skip")}>
              {onlyResource ? "Next step" : "Skip"}
            </Button>
            {!onlyResource && <Button onClick={() => action("done")}>Done with this step</Button>}
          </fieldset>
          <form
            className="flex gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              command(message);
            }}
          >
            <input
              className="rounded border px-2 bg-background min-w-0 flex-1"
              aria-label="Session command" maxLength={1000}
              placeholder="Ask a question or say “pause”"
              value={message}
              onChange={(e) => M(e.target.value)}
            />
            <Button disabled={busy || !message.trim()} variant="outline">
              Send
            </Button>
          </form>
          {response && <p role="status">{response}</p>}
          {!!s.conversation?.length&&<div className="space-y-2 max-h-48 overflow-y-auto rounded border p-2" aria-label="Private activity conversation">
            {s.conversation.slice(-6).map((turn,i)=><div className="text-sm space-y-1" key={i}><p className="font-medium break-words">You: {turn.question}</p><p className="break-words">DW: {turn.answer}</p><p className="text-xs text-muted-foreground">{turn.source==="local"?"Local guidance":"Conversation provider"}</p></div>)}
            <Button size="sm" variant="ghost" disabled={busy} onClick={()=>save({...s,conversation:[]})}>Clear saved activity conversation</Button>
          </div>}
          {!scheduled && !readiness.data?.providerEnabled && <p className="text-xs text-muted-foreground">Local questions use your saved activity. Unrestricted AI conversation is not enabled.</p>}
          {s.plan.kind==="cook"&&<details className="border rounded p-2">
            <summary className="cursor-pointer text-sm">Additional cooking timers</summary>
            <div className="space-y-2 mt-2">
              {(s.timers??[]).map(t=><div className="flex justify-between items-center gap-2" key={t.id}><span className="text-sm break-words">{t.label}: {t.deadline>now?format(Math.ceil((t.deadline-now)/1000)):"Time up — check safe doneness"}</span><Button size="sm" variant="ghost" disabled={busy} onClick={()=>save({...s,timers:(s.timers??[]).filter(x=>x.id!==t.id)})}>Remove</Button></div>)}
              <label className="text-xs block">Timer name<input className="block border rounded bg-background p-1 w-full" value={timerLabel} onChange={e=>setTimerLabel(e.target.value)} maxLength={80}/></label>
              <label className="text-xs block">Minutes<input type="number" className="block border rounded bg-background p-1 w-full" min={1} max={1440} value={timerMinutes} onChange={e=>setTimerMinutes(Number(e.target.value))}/></label>
              <Button type="button" size="sm" disabled={busy||!timerLabel.trim()||!Number.isInteger(timerMinutes)||timerMinutes<1||timerMinutes>1440||(s.timers?.length??0)>=8} onClick={()=>{save({...s,timers:[...(s.timers??[]),{id:crypto.randomUUID(),label:timerLabel.trim(),deadline:Date.now()+timerMinutes*60000}]});setTimerLabel("");}}>Add timer</Button>
              <p className="text-xs">These timestamps persist with your session. Use kitchen timers for safety-critical cooking; background alerts are not guaranteed.</p>
            </div>
          </details>}
          <details>
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">Commands and help</summary>
            <p>
              Try start, pause, resume, repeat, back, skip, done or what’s next. Use your keyboard’s
              dictation if on-device commands are unavailable. Ask questions within the activity. Local answers use saved instructions; a configured provider requires your permission.
            </p>
            {readiness.data?.providerEnabled && <label className="flex gap-2 text-xs"><input type="checkbox" checked={allowModel} onChange={e=>setAllowModel(e.target.checked)}/>Allow configured conversation provider to receive this activity step and recent private activity messages</label>}
            {scheduled && <LocalControls prompt={prompt} onCommand={command} move={step.move} />}
          </details>
          {!scheduled && <LocalControls prompt={prompt} onCommand={command} move={step.move} />}
          <ActivityResources resources={resources} />
          <Button
            disabled={busy}
            variant="secondary"
            onClick={() => save(change(s, "pause", Date.now()), true)}
          >
            Pause & close
          </Button>
        </>
      ) : (
        <>
          <p role="status">{feedback(s)}</p>
          {s.logKey && <ReportedWorkout session={s} />}
          <p className="text-sm">
            Your session record is separate from workout, recipe and lesson completion.
          </p>
          <div className="flex flex-wrap gap-2">
            {(["easy", "right", "hard"] as const).map((e) => (
              <Button
                key={e}
                disabled={busy}
                variant={s.effort === e ? "default" : "outline"}
                onClick={() => save({ ...s, effort: e })}
              >
                {e === "right" ? "Just right" : e === "easy" ? "Easy" : "Hard"}
              </Button>
            ))}
          </div>
          <textarea
            aria-label="Private note"
            className="w-full p-2 rounded border bg-background"
            placeholder="Optional private note for next time"
            maxLength={1000}
            value={note}
            onChange={(e) => N(e.target.value)}
          />
          <Button disabled={busy} onClick={() => save({ ...s, note }, true)}>
            Save check-in & close
          </Button>
          <Button variant="ghost" disabled={busy} onClick={() => action("back")}>
            Review last step
          </Button>
        </>
      )}
      {s.plan.calendarSource && (
        <fieldset disabled={busy} className="space-y-2 rounded-lg border p-3">
          <legend className="text-sm font-medium">Report how it went</legend>
          <p className="text-xs text-muted-foreground">Your report appears in Weekly Review.</p>
          {s.calendarReceipt && (
            <p className="text-sm" role="status">Saved: {guidedCalendarStatusLabels[s.calendarReceipt.status]}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => reportOutcome("completed")}>I finished</Button>
            <Button size="sm" variant="outline" onClick={() => reportOutcome("partial")}>I made partial progress</Button>
            <Button size="sm" variant="ghost" onClick={() => reportOutcome("continue_later")}>Continue later</Button>
          </div>
        </fieldset>
      )}
      <details>
        <summary>Session record</summary>
        {s.marks.map((m, i) => (
          <p className="text-sm break-words" key={i}>
            {m} · {s.plan.steps[i].text}
          </p>
        ))}
        {scheduled && !s.deadline && (
          <Button disabled={busy} variant="ghost" onClick={() => (confirm ? save(null) : C(true))}>
            {confirm ? "Confirm clearing saved progress" : "Clear saved session progress"}
          </Button>
        )}
      </details>
      {!scheduled && !s.deadline && (
        <div className="flex gap-2 flex-wrap">
          <Button disabled={busy} variant="outline" onClick={swap}>
            Choose another activity
          </Button>
          <Button disabled={busy} variant="ghost" onClick={() => (confirm ? save(null) : C(true))}>
            {confirm ? "Confirm erase" : "Erase session"}
          </Button>
        </div>
      )}
    </div>
  );
}

// The walk-through and the factual workout log have independent completion.
function ReportedWorkout({ session }: { session: Session }) {
  const client = useQueryClient();
  const [raw, set] = useState<Record<string, string>>({});
  const done = ids.filter((k) =>
    session.plan.steps.some((st, i) => st.move === k && session.marks[i] === "done")
  );
  const entries = done
    .filter((k) => raw[k]?.trim())
    .map((move) => ({ move, values: raw[move].trim().split(/[, ]+/).map(Number) }));
  const result = logSchema.safeParse({
    requestId: session.logKey,
    effort: session.effort === "right" ? "manageable" : session.effort,
    entries,
  });
  const save = useMutation({
    mutationFn: async () => {
      if (!result.success) throw Error();
      return apiRequest("POST", "/api/operating-cycle/workouts", result.data);
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["/api/workout-sessions"] });
      client.invalidateQueries({ queryKey: ["/api/operating-cycle/workouts"] });
    },
  });
  if (!done.length) return null;
  return (
    <details>
      <summary>Log actual workout results</summary>
      <p>
        Choose effort below. Enter only what you performed, using whole minutes or reps separated by
        commas for each set. Leave unused movements blank. Only one log can be saved for this
        session.
      </p>
      <fieldset disabled={save.isPending || save.isSuccess} className="space-y-2">
        {done.map((k) => (
          <label key={k} className="block">
            {moves[k][0]} · {timed(k) ? "minutes" : "reps per set"}
            <input
              className="block border rounded p-2 bg-background w-full"
              value={raw[k] || ""}
              onChange={(e) => set({ ...raw, [k]: e.target.value })}
            />
          </label>
        ))}
        <Button disabled={!result.success} onClick={() => save.mutate()}>
          Save to workout history
        </Button>
      </fieldset>
      {save.isSuccess && <p role="status">Workout recorded.</p>}
      {save.isError && (
        <p role="alert">
          Check workout history before retrying. A saved log cannot be overwritten here.
        </p>
      )}
    </details>
  );
}
