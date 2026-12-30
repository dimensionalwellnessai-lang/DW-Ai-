import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/queryClient";
import { calendarDate } from "@/lib/calendar-activity";
import { calendarEventHref } from "@/lib/calendar-view";
import { JourneyLink } from "@/lib/journey-navigation";
import { useAuth } from "@/hooks/use-auth";
import { dayConditions, type DayCheck, type DayAdjustment } from "@shared/day-adjustment";

type Condition = DayCheck["conditions"][number];
type AdjustmentResult = DayAdjustment & { timezone: string };
type SavedAdjustment = { conditions: Condition[]; next: string; water: boolean; result?: AdjustmentResult };
const commonConditions: Condition[] = ["missed_activity", "low_energy", "running_late", "changed_priority", "overwhelmed", "unexpected_appointment"];
const otherConditions = dayConditions.filter(condition => !commonConditions.includes(condition));

function conditionLabel(condition: Condition) {
  const label = condition.replaceAll("_", " ");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function DayAdjustmentPanel({ initiallyOpen = false }: { initiallyOpen?: boolean }) {
  const { user } = useAuth();
  const client = useQueryClient();
  const day = new Date().toDateString();
  const cacheKey = ["local-day-adjustment", user?.id, day];
  const [saved] = useState(() => user && client.getQueryData<SavedAdjustment>(cacheKey));
  const [open, setOpen] = useState(initiallyOpen);
  const [conditions, setConditions] = useState<Condition[]>(saved ? saved.conditions : []);
  const [next, setNext] = useState(saved ? saved.next : "");
  const [water, setWater] = useState(saved ? saved.water : false);
  const resultPanel = useRef<HTMLElement | null>(null);
  const [result, setResult] = useState<AdjustmentResult | undefined>(saved ? saved.result : undefined);
  useEffect(() => {
    if (user) client.setQueryData<SavedAdjustment>(["local-day-adjustment", user.id, day], { conditions, next, water, result });
  }, [client, conditions, day, next, result, user?.id, water]);
  const ask = useMutation({
    networkMode: "always",
    mutationFn: async (input: DayCheck) =>
      (await apiRequest("POST", "/api/operating-cycle/adjust-day?" + new URLSearchParams({
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      }), input)).json() as Promise<AdjustmentResult>,
    onSuccess: setResult,
  });
  useEffect(() => {
    if (ask.isSuccess && result) {
      resultPanel.current?.focus({ preventScroll: true });
      resultPanel.current?.scrollIntoView({ block: "nearest" });
    }
  }, [ask.isSuccess, result]);
  const commitment = result?.nextCommitment;
  const link = commitment?.calendarEventId
    ? calendarEventHref(commitment.calendarEventId, calendarDate(commitment.start) ?? undefined, "day")
    : commitment?.taskId ? "/tasks?selected=" + encodeURIComponent(commitment.taskId) : null;
  function choice(condition: Condition) {
    return <label key={condition} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm hover:bg-muted/40">
      <input className="size-4 shrink-0 accent-primary" type="checkbox" disabled={ask.isPending} checked={conditions.includes(condition)} onChange={event => {
        const checked = event.target.checked;
        setConditions(current => checked ? [...current, condition] : current.filter(item => item !== condition));
        ask.reset();
        setResult(undefined);
      }} />
      {conditionLabel(condition)}
    </label>;
  }
  const form = (
    <div className="space-y-3">
      <fieldset className="grid grid-cols-1 min-[370px]:grid-cols-2">
        <legend className="mb-1 text-sm">What changed?</legend>
        {commonConditions.map(choice)}
      </fieldset>
      <details>
        <summary className="min-h-11 cursor-pointer py-2.5 text-sm text-muted-foreground">More circumstances</summary>
        <div className="grid grid-cols-1 min-[370px]:grid-cols-2">{otherConditions.map(choice)}</div>
      </details>
      <label className="block text-sm">What do I want to do first? <span className="text-muted-foreground">Optional</span>
        <Input maxLength={180} className="mt-1 min-h-11" disabled={ask.isPending} value={next} onChange={event => { setNext(event.target.value); ask.reset(); setResult(undefined); }} />
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input className="size-4 accent-primary" type="checkbox" disabled={ask.isPending} checked={water} onChange={event => { setWater(event.target.checked); ask.reset(); setResult(undefined); }} />
        Have water after my first activity
      </label>
      <Button className="min-h-11" disabled={ask.isPending} onClick={() => ask.mutate({ conditions, nextAction: next.trim() || undefined, waterAfter: water })}>
        {ask.isPending ? "Checking your saved day…" : "Review my remaining day"}
      </Button>
      {ask.isError && <p role="alert" className="text-sm text-destructive">DW couldn’t check your saved day. Check your connection and try again.</p>}
    </div>
  );
  const outcome = result && (
    <section ref={resultPanel} tabIndex={-1} aria-label="Adjusted day suggestion" className="space-y-3 rounded-xl border border-border/65 bg-card/55 px-4 py-4 focus:outline-none">
      <div role="status">
        <p className="text-xs font-medium text-primary">Start here</p>
        <p className="font-medium">{result.first}</p>
      </div>
      {result.guidance.length > 0 && <ul className="list-disc space-y-1 ps-4 text-sm text-muted-foreground">{result.guidance.map(guidance => <li key={guidance}>{guidance}</li>)}</ul>}
      {commitment && <div className="space-y-1">
        <p className="text-xs font-medium text-muted-foreground">Next saved commitment</p>
        {link ? <JourneyLink href={link} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary">
          {commitment.title} <ChevronRight className="size-4" aria-hidden="true" />
        </JourneyLink> : <p className="text-sm">{commitment.title}</p>}
        <p className="text-xs text-muted-foreground">{new Date(commitment.start).toLocaleTimeString([], { timeZone: result.timezone, hour: "numeric", minute: "2-digit" })}</p>
      </div>}
      <p className="text-xs text-muted-foreground">Your schedule and recorded outcomes stayed the same.</p>
    </section>
  );
  const content = (
    <div className="space-y-4 pb-4">
      {outcome}
      <details open={result ? undefined : true}>
        <summary hidden={!result} className={result ? "flex min-h-11 cursor-pointer items-center gap-2 text-sm text-primary" : undefined}>
          Change answers <ChevronDown className="size-4" aria-hidden="true" />
        </summary>
        {form}
      </details>
    </div>
  );
  if (initiallyOpen) return <section data-testid="day-adjustment" aria-label="Adjust your day">{content}</section>;
  return (
    <details open={open} onToggle={event => setOpen(event.currentTarget.open)} className="border-y border-border/60" data-testid="day-adjustment">
      <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 py-2 font-medium text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        My day changed — help me adjust <ChevronDown aria-hidden="true" className="size-4" />
      </summary>
      {content}
    </details>
  );
}
