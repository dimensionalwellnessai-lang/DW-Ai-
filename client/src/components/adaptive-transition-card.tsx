import { calendarAgendaItemHref, calendarEventHref, calendarViewHref } from "@/lib/calendar-view";
import { JourneyLink, useJourneyNavigation } from "@/lib/journey-navigation";
import {useTransitionProjection} from "@/hooks/use-life-projections";
import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link,useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, parseApiError } from "@/lib/queryClient";
import { calendarDate } from "@/lib/calendar-activity";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { transitionChatUrl, type TransitionView, type TransitionItem, type TransitionAction, type TransitionRecord } from "@shared/transitions";
import { supportCues } from "@shared/recovery";
import { homeTransition } from "@/features/home/home-rail-policy";

function scheduledTime(item: TransitionItem, zone?: string | null) {
  return new Intl.DateTimeFormat(undefined, { timeZone: zone || undefined, weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(item.start));
}

function TransitionControls({ item, zone, queryKey, onPlan,support }: { item: TransitionItem; zone?: string | null; queryKey: string[]; onPlan: () => void;support?:TransitionView["support"] }) {
  const qc = useQueryClient();
  const [note, setNote] = useState(item.record.note || "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { setNote(item.record.note || ""); }, [item.record.note, item.key]);
  const mutation = useMutation({
    mutationFn: async ({action, text}: {action: TransitionAction; text?: string}) =>
      (await apiRequest("POST", "/api/transitions/action", { key: item.key, revision:item.record.revision, action, ...(text !== undefined ? {note:text} : {}) })).json() as Promise<{record:TransitionRecord}>,
    onSuccess: async ({record}, vars) => {
      setError("");
      setMessage(vars.action === "save_note" ? "Continuation note saved privately." : vars.action === "clear_note" ? "Continuation note removed." : `Recorded: ${record.status}. Your calendar has not changed.`);
      await qc.invalidateQueries({queryKey});
    },
    onError: async (err) => { setError(parseApiError(err)); setMessage(""); await qc.invalidateQueries({queryKey}); },
  });
  const act = (action: TransitionAction, text?: string) => mutation.mutate({action,text});
  const status = item.record.status;
  return (
    <div className="space-y-3 rounded-xl border border-border p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-medium text-sm break-words">{item.title}{item.external&&<span className="block text-xs text-muted-foreground">Imported calendar commitment · source manages reminders</span>}</p>
        <span className="text-xs text-muted-foreground">{scheduledTime(item,zone)}</span>
      </div>
      {item.conflicts > 0 && <p className="text-xs text-muted-foreground" role="status">Overlapping activities detected. Check your plan before starting.</p>}
      <p className="text-sm text-muted-foreground">{support?supportCues[support.cue]+" You can choose rest or adjust your schedule.":"Save where you are, prepare what you need, then begin with one manageable action. You can choose rest or adjust your schedule."}</p>
      {support?.feedback==="not_helpful"&&<p className="text-xs">You reported this cue wasn't helpful. <Link href="/my-plan?view=support" className="underline">Choose another cue</Link>; DW won't switch it without you.</p>}
      <label className="block text-xs font-medium" htmlFor="transition-continuation">Private continuation note</label>
      <Textarea id="transition-continuation" value={note} maxLength={500} onChange={e=>setNote(e.target.value)} placeholder="What did I finish? What is my next step when I return?" rows={2}/>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" disabled={mutation.isPending || !note.trim() || note.trim() === item.record.note} onClick={()=>act("save_note",note)}>Save note</Button>
        {item.record.note && <Button variant="ghost" size="sm" disabled={mutation.isPending} onClick={()=>act("clear_note")}>Clear saved note</Button>}
      </div>
      <p className="text-xs text-muted-foreground">Reported transition: {status}. A calendar time or reminder does not record completion.</p>
      <div className="flex flex-wrap gap-2">
        {status === "pending" && <Button size="sm" disabled={mutation.isPending} onClick={()=>act("prepare")}>Wrap up & prepare</Button>}
        {(status==="pending" || status==="preparing") && <Button size="sm" variant="outline" disabled={mutation.isPending} onClick={()=>act("ready")}>Ready</Button>}
        {status !== "started" && <Button size="sm" variant="outline" disabled={mutation.isPending} onClick={()=>act("start")}>I've started</Button>}
        <Button size="sm" variant="outline" disabled={mutation.isPending} onClick={()=>act("complete")}>I completed it</Button>
        <Button size="sm" variant="outline" disabled={mutation.isPending} onClick={()=>act("partial")}>Partial</Button>
        <Button size="sm" variant="ghost" disabled={mutation.isPending} onClick={()=>act("rest")}>Choose rest</Button>
        <Button size="sm" variant="ghost" disabled={mutation.isPending} onClick={()=>act("skip")}>Skip</Button>
        <Button size="sm" variant="ghost" disabled={mutation.isPending} onClick={onPlan}>Review or adjust plan</Button>
      </div>
      {message && <p className="text-xs" role="status">{message}</p>}
      {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
    </div>
  );
}

export function AdaptiveTransitionCard({ compact = false }: { compact?: boolean }) {
  const {user} = useAuth();
  const [, navigate] = useLocation();
  const { open } = useJourneyNavigation();
  const qc = useQueryClient();
  const queryKey = ["/api/transitions", user?.id || ""];
  const [expanded,setExpanded]=useState(false);
  const [selected, setSelected] = useState<"now"|"next"|"recent"|null>(null);
  const [prefError,setPrefError] = useState("");
  const [showNotes,setShowNotes] = useState(false);
  const [noteError,setNoteError] = useState("");
  const query = useTransitionProjection(user?.id);
  const prefs = useMutation({
    mutationFn: async (enabled:boolean) => (await apiRequest("PUT","/api/transitions/preferences",{enabled,timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"})).json(),
    onSuccess:async()=>{setPrefError("");await qc.invalidateQueries({queryKey});},
    onError:(err)=>setPrefError(parseApiError(err)),
  });
  const clearSavedNote = useMutation({
    mutationFn: async (record: TransitionRecord) => (await apiRequest("POST","/api/transitions/action",{key:record.key,revision:record.revision,action:"clear_note"})).json(),
    onSuccess:async()=>{setNoteError("");await qc.invalidateQueries({queryKey});},
    onError:async(err)=>{setNoteError(parseApiError(err));await qc.invalidateQueries({queryKey});},
  });
  if (!user) return null;
  if (query.isError || !query.data) return query.isError ? (
    <p className="text-xs text-muted-foreground" role="status">Transition support unavailable. <Button variant="ghost" size="sm" onClick={()=>void query.refetch()}>Retry</Button></p>
  ) : null;
  const view = query.data;
  const imminent = view.next && Date.parse(view.next.start) - Date.parse(view.asOf) <= view.preferences.leadMinutes * 60000;
  const lead = homeTransition(view, Date.parse(view.asOf));
  const focus = (selected ? view[selected] : null) || (compact ? lead?.item : (imminent ? view.next : null) || view.now || view.next || view.recent);
  const focusDate = focus ? calendarDate(focus.start) ?? undefined : undefined;
  const exactHref = focus && (focus.end || focus.kind === "task") && calendarAgendaItemHref({
    id: focus.kind === "task" ? focus.sourceId : `${focus.sourceId}:${Date.parse(focus.start)}`,
    kind: focus.kind, start: focus.start, calendarSource: focus.calendarSource, external: focus.external,
  }, "day", focusDate, view.preferences.timeZone ?? undefined);
  const oldEventHref = focus?.kind === "event" && !focus.external && !focus.recurring && focusDate
    ? calendarEventHref(focus.sourceId, focusDate, "day") : undefined;
  const focusHref = exactHref || oldEventHref || (focus?.kind === "task" ? `/tasks?selected=${encodeURIComponent(focus.sourceId)}` : calendarViewHref(focus ? "day" : "agenda", focusDate));
  const focusLabel = focus?.kind === "task" ? "Open scheduled task"
    : exactHref && focus?.kind === "routine" ? "Open scheduled routine"
    : exactHref || oldEventHref ? "Open calendar event" : focus ? "Open day schedule" : "Open Calendar";
  const timing = selected || lead?.timing;
  const actionLabel = timing === "recent" ? "Record what happened" : "Prepare or record outcome";
  return (
    <Card data-testid="adaptive-transition-card">
      <CardContent className="space-y-2 pt-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold text-sm">{compact && timing === "recent" ? "Catch up" : "Now & next"}</h2>
          {!compact && <Link className="text-xs underline text-primary" href="/calendar?view=agenda">View schedule</Link>}
        </div>
        {compact && focus && (
          <div className="space-y-0.5">
            <p className="break-words font-medium">{focus.title}</p>
            <p className="text-xs text-muted-foreground">{timing === "recent" ? "Outcome still open" : timing === "now" ? "Scheduled now" : "Upcoming"} · {scheduledTime(focus, view.preferences.timeZone)}</p>
          </div>
        )}
        {(!compact || expanded) && (["now","next","recent"] as const).map(kind=> {
          const item = view[kind];
          return item ? <button key={kind} type="button" onClick={()=>{setSelected(kind);setExpanded(true);}} className="w-full flex items-center justify-between gap-3 rounded-lg p-2 text-left hover:bg-muted/40" aria-pressed={focus?.key===item.key}>
            <span><span className="block text-xs text-muted-foreground">{kind==="now" ? "Scheduled now (not observed)" : kind==="next" ? "Next" : "Recent — no outcome reported"}</span><span className="text-sm break-words">{item.title}</span></span>
            <span className="shrink-0 text-xs text-muted-foreground">{scheduledTime(item,view.preferences.timeZone)}</span>
          </button> : null;
        })}
        {!focus && <p className="text-sm text-muted-foreground">{compact ? "No timed commitments need attention." : "No unresolved timed task or calendar event. You can rest or review your existing plan."}</p>}
        <div className={compact ? "flex flex-wrap items-center gap-x-3" : "space-y-2"}>
          {(compact || exactHref || oldEventHref) && <JourneyLink className="inline-flex min-h-11 items-center text-sm font-medium text-primary" href={focusHref}>{focusLabel}</JourneyLink>}
          <Button className={compact ? "min-h-11 px-1" : "w-full"} size="sm" variant={compact ? "ghost" : "outline"} aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded ? "Hide transition details" : focus ? actionLabel : "Transition preferences"}</Button>
        </div>
        <div hidden={!expanded} className="space-y-3">
        {prefError && <p role="alert" className="text-xs text-destructive">{prefError}</p>}
        <Button size="sm" variant="ghost" disabled={prefs.isPending} onClick={()=>prefs.mutate(!view.preferences.enabled)}>{view.preferences.enabled ? "Turn off advance support" : "Turn on advance support"}</Button>
        <p className="text-xs text-muted-foreground">{view.preferences.enabled ? `Uses your existing ${view.preferences.leadMinutes}-minute reminder preference; ${view.preferences.notificationsEnabled ? "advance reminders are enabled in settings" : "enable pre-task notifications in Accountability settings for push delivery"}.` : "Turn on private, guided advance reminders without creating a separate schedule."}</p>
        {focus && <TransitionControls key={user.id+focus.key} item={focus} zone={view.preferences.timeZone} queryKey={queryKey} support={view.support} onPlan={()=>open(focusHref)}/>}
        {view.lastReported && <p className="text-xs text-muted-foreground" role="status">Latest reported scheduled outcome: {view.lastReported.title} — {view.lastReported.record.status}.</p>}
        {view.excluded > 0 && <p className="text-xs text-muted-foreground">Some records need an explicit time zone or valid start/end before they can support transitions.</p>}
        {view.savedNotes.length > 0 && <>
          <Button variant="ghost" size="sm" onClick={()=>setShowNotes(v=>!v)}>{showNotes ? "Hide" : "Show"} saved continuation notes ({view.savedNotes.length})</Button>
          {showNotes && <div className="space-y-2">
            {view.savedNotes.map(record=><div key={record.key} className="rounded-lg border p-2">
              <p className="whitespace-pre-wrap break-words text-sm">{record.note}</p>
              <Button variant="ghost" size="sm" disabled={clearSavedNote.isPending} onClick={()=>clearSavedNote.mutate(record)}>Delete note</Button>
            </div>)}
            {noteError && <p className="text-xs text-destructive" role="alert">{noteError}</p>}
          </div>}
        </>}
        <Button className="w-full" variant="outline" size="sm" onClick={()=>open(transitionChatUrl())}>Help me transition with DW</Button>
        <Button className="w-full" variant="ghost" size="sm" onClick={()=>navigate("/accountability")}>Notification settings</Button>
        </div>
      </CardContent>
    </Card>
  );
}
