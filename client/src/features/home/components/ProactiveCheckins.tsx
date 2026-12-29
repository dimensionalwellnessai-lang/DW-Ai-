import { knowledgeSummaryText } from "@shared/knowledge";
import { executionSummaryText } from "@shared/execution";
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Bell, CheckCircle2 } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { apiRequest, parseApiError, queryClient } from "@/lib/queryClient";
import { requestNotificationPermission } from "@/lib/notifications";
import { ensurePushSubscription, isWebPushSupported } from "@/lib/push-subscription";
import { supportCues } from "@shared/recovery";
import type { ProactiveStatus } from "@shared/operating-cycle-proactive";

export function ProactiveCheckins({userId,timezone}: {userId:string;timezone:string}) {
  const key = ["/api/operating-cycle/proactive",userId];
  const status = useQuery<ProactiveStatus>({
    queryKey:key, queryFn:async () => (await apiRequest("GET",key[0])).json(),
    refetchInterval:60_000,refetchOnWindowFocus:true,retry:false,staleTime:0,
  });
  const save=useMutation({
    mutationFn:async (settings:{enabled:boolean;attentionEnabled:boolean;timezone:string}) =>
      (await apiRequest("PUT",key[0],settings)).json() as Promise<ProactiveStatus>,
    onSuccess: data => queryClient.setQueryData(key,data),
  });
  const [device,setDevice]=useState("");
  const [enrolling,setEnrolling]=useState(false);
  const data=status.data;
  const timing=data?.timing;
  const review=data?.lastReview;
  async function enroll() {
    setEnrolling(true); setDevice("");
    try {
      const permission=await requestNotificationPermission();
      if(!permission.granted) {
        setDevice("Device notifications are not allowed. Your check-ins will still be in DWAI.");
        return;
      }
      setDevice(await ensurePushSubscription()
        ? "Notifications registered on this browser. Delivery depends on your device settings."
        : "Could not register this browser. Your check-ins will still be in DWAI.");
    } catch { setDevice("Could not register this browser. Your check-ins will still be in DWAI."); }
    finally {setEnrolling(false);}
  }
  return (
    <section aria-label="Background check-ins" className="rounded-xl border border-border p-3 space-y-3">
      <div className="flex items-start gap-2">
        <Bell className="h-4 w-4 mt-1 text-primary shrink-0" aria-hidden="true"/>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold">Background check-ins</h3>
          <p className="text-xs text-muted-foreground">Let DW keep reviewing your saved plans, priorities and habits even when you close the app. DW never changes your plan without approval.</p>
        </div>
      </div>
      {status.isPending && <p className="text-xs text-muted-foreground">Loading check-in preferences…</p>}
      {status.isError && <div className="text-xs text-muted-foreground">Unable to load check-ins. <Button size="sm" variant="ghost" onClick={()=>void status.refetch()}>Retry</Button></div>}
      {data && timing && <>
        <Button size="sm" variant={data.enabled?"outline":"default"} disabled={save.isPending}
          onClick={()=>save.mutate({enabled:!data.enabled,attentionEnabled:data.attentionEnabled,timezone:data.enabled?(data.timezone??timezone):timezone})}>
          {data.enabled?"Turn off background check-ins":"Turn on background check-ins"}
        </Button>
        {data.enabled && <>
          <p className="flex items-center gap-1.5 text-xs font-medium"><CheckCircle2 className="h-3.5 w-3.5 text-primary" aria-hidden="true"/> Background reviews enabled</p>
          <p className="text-xs text-muted-foreground">
            {timing.accountabilityEnabled===false?"Accountability notifications are paused; private reviews continue.":<>
              Morning: {timing.morningBriefingEnabled===false?"off":timing.morningBriefingTime??"08:00"} · Evening: {timing.eveningSummaryEnabled===false?"off":timing.eveningSummaryTime??"21:00"}
              {timing.quietHoursEnabled&&<> · Quiet hours: {timing.quietHoursStart}–{timing.quietHoursEnd}</>}
            </>}
            {" "}({data.timezone})
          </p>
          <Link href="/accountability/settings" className="text-xs text-primary underline">Manage notification times</Link>
          {data.timezone!==timezone && <Button size="sm" variant="outline" disabled={save.isPending}
            onClick={()=>save.mutate({enabled:true,attentionEnabled:data.attentionEnabled,timezone})}>Use current time zone for DWAI ({timezone})</Button>}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={data.attentionEnabled} disabled={save.isPending}
              onChange={event=>save.mutate({enabled:true,attentionEnabled:event.target.checked,timezone:data.timezone??timezone})}/>
            Gentle check-in when a task is overdue (at most once a day)
          </label>
          {isWebPushSupported()?<Button size="sm" variant="outline" disabled={enrolling} onClick={()=>void enroll()}>
            {enrolling?"Registering…":"Enable device notifications"}
          </Button>:<p className="text-xs text-muted-foreground">Device push is unavailable here. Your check-ins will stay in the DWAI notification inbox.</p>}
          {device&&<p role="status" className="text-xs text-muted-foreground">{device}</p>}
          {data.lastError&&<p className="text-xs text-destructive">{data.lastError}</p>}
          {review?<div className="space-y-1.5 rounded-lg bg-muted/40 p-3">
            <p className="text-xs font-medium">Last background review</p>
            <p className="text-xs text-muted-foreground">{new Date(review.reviewedAt).toLocaleString([], {timeZone:review.timezone})}</p>
            <p className="text-sm">{review.openTasks} open tasks · {review.activeGoals} goals · {review.activeProjects} projects</p>
            <p className="text-xs">{review.remainingAgendaCount} remaining agenda items · {review.dailyHabitsLoggedToday}/{review.dailyHabits} daily habits logged</p>
            {review.overdueCount>0&&<div className="space-y-1">
              <p className="text-sm font-medium">{review.overdueCount} tasks past their saved time or due date</p>
              <ul className="pl-4 list-disc text-xs">{review.overdueTasks.map(task=><li key={task.id}>{task.title}</li>)}</ul>
              <Link href="/tasks" className="text-xs text-primary underline">Review your tasks</Link>
            </div>}
            {review.transformation?.status==="active"&&<p className="text-xs">Becoming Me: Day {review.transformation.nextDay} · {review.transformation.title} — {review.transformation.completedDays}/90 recorded. <Link href="/talk?prefill=What%27s%20my%20lesson%20today%3F" className="underline">Learn with DW</Link></p>}
            {review.knowledge&&<p className="text-xs">{knowledgeSummaryText(review.knowledge)} <Link href="/my-plan?view=health" className="underline">System health</Link></p>}
            {review.execution&&<p className="text-xs">{executionSummaryText(review.execution)} <Link href="/my-plan?view=assignments" className="underline">Review DW assignments</Link></p>}
            {review.recoveryAttention&&<p className="text-xs">Some saved records need verification. <Link href="/my-plan?view=health" className="underline">Review recovery & approvals</Link></p>}
            {review.support&&<p className="text-xs">Your selected cue: {supportCues[review.support.cue]} <Link href="/my-plan?view=support" className="underline">Adjust support</Link></p>}
            {review.suggestedNext&&<p className="text-xs">Suggested next step: {review.suggestedNext}</p>}
            {review.scheduleWarnings>0&&<p className="text-xs text-muted-foreground">Some recurring schedule items need manual review.</p>}
          </div>:<p className="text-xs text-muted-foreground">Waiting for the first server review. DW checks approximately every 15 minutes while the server is running.</p>}
        </>}
        {save.isError&&<p role="alert" className="text-xs text-destructive">{parseApiError(save.error)}</p>}
      </>}
    </section>
  );
}
