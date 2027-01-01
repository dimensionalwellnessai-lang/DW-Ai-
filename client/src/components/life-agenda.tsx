import {DayAdjustmentPanel} from "./day-adjustment";
import { TogetherButton } from "@/components/together";
import { scheduledActivityKind, scheduledAgendaPlan, scheduledSourceForAgendaItem } from "@shared/together";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { apiRequest,parseApiError } from "@/lib/queryClient";
import { localDate } from "@shared/life-os";
import type { CycleAgendaItem,CycleSnapshot } from "@shared/operating-cycle";
import { isRouteEnabled } from "@/routes/registry";
import { calendarAgendaItemHref } from "@/lib/calendar-view";
import { JourneyLink } from "@/lib/journey-navigation";

type Agenda={date:string;timezone:string;items:CycleAgendaItem[];uncertain:string[];calendar:CycleSnapshot["externalCalendar"]};
export function LifeAgenda(){const {user}=useAuth();return user?<OwnerAgenda key={user.id} userId={user.id}/>:null;}
function OwnerAgenda({userId}:{userId:string}){
  const timezone=Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";
  const [date,setDate]=useState(()=>localDate(Date.now(),timezone));
  const q=useQuery<Agenda>({queryKey:["/api/operating-cycle","agenda",userId,date,timezone],queryFn:async()=>(await apiRequest("GET","/api/operating-cycle/agenda?date="+encodeURIComponent(date)+"&timezone="+encodeURIComponent(timezone))).json(),enabled:!!date,retry:false,refetchOnWindowFocus:true});
  const move=(days:number)=>{const t=Date.parse(date+"T00:00:00Z");if(Number.isFinite(t))setDate(new Date(t+days*86400000).toISOString().slice(0,10));};
  const clock=(s:string)=>new Date(s).toLocaleTimeString([],{hour:"numeric",minute:"2-digit",timeZone:timezone});
  return <section className="rounded-xl border bg-card p-4 space-y-3" aria-label="Unified saved schedule">
    <h2 className="font-semibold">Your schedule</h2>
    <DayAdjustmentPanel/>
    <p className="text-xs text-muted-foreground">Saved DWAI tasks, recurring routines and approved external calendar records, in one view. {timezone}</p>
    <div className="flex items-center flex-wrap gap-2"><Button variant="outline" size="sm" onClick={()=>move(-1)} disabled={!date}>Previous</Button><input aria-label="Schedule date" className="border rounded p-2 text-sm bg-background" type="date" value={date} onChange={e=>setDate(e.target.value)}/><Button variant="outline" size="sm" onClick={()=>move(1)} disabled={!date}>Next</Button><Button size="sm" variant="ghost" onClick={()=>setDate(localDate(Date.now(),timezone))}>Today</Button></div>
    {q.isError&&<p role="alert" className="text-sm">{parseApiError(q.error)} <Button variant="ghost" size="sm" onClick={()=>q.refetch()}>Retry</Button></p>}
    {q.isPending&&date&&<p className="text-sm">Loading saved schedule…</p>}
    {q.data&&<>
      {q.data.calendar&&<p className="text-xs text-muted-foreground">Last saved calendar read: {new Date(q.data.calendar.capturedAt).toLocaleString()}. {q.data.calendar.assistantOnly} assistant-only records excluded. <Link href="/my-plan?view=learning" className="underline">Manage source</Link></p>}
      {q.data.uncertain.length>0&&<p role="status" className="text-sm">Some commitments are unverified. Do not treat empty time as available until the source is refreshed.</p>}
      {!q.data.items.length&&<p className="text-sm text-muted-foreground">No saved activities for this date{q.data.uncertain.length?", but the schedule may be incomplete":""}.</p>}
      {q.data.items.map(item=>{
        const detailHref = isRouteEnabled("/calendar") ? calendarAgendaItemHref(item) : undefined;
        const plan = !item.calendarSource || !detailHref
          ? scheduledAgendaPlan({ ...item, scheduledSource: scheduledSourceForAgendaItem(item, timezone) }, scheduledActivityKind(item.eventType)) : null;
        return <article key={item.id} className="border-t pt-3 space-y-1">
        <p className="text-xs text-muted-foreground">{item.allDay?"All day":clock(item.start)+" – "+clock(item.end)} · {item.external?"Approved external record (read-only)":item.kind==="routine"?"Routine":item.taskId?"Task":"Calendar"}</p>
        <p className="text-sm font-medium">{item.title}{item.completed?" · Recorded complete":""}</p>
        {detailHref && <JourneyLink href={detailHref} className="inline-flex min-h-11 items-center text-sm text-primary">Open scheduled activity</JourneyLink>}
        {plan && <TogetherButton plan={plan} />}
        {item.description&&<details><summary className="text-xs cursor-pointer">Instructions / notes</summary><p className="text-sm whitespace-pre-wrap break-words">{item.description}</p></details>}
      </article>})}
    </>}
    <div className="flex gap-3 flex-wrap">{isRouteEnabled("/calendar")&&<Link href="/calendar" className="text-xs underline text-primary">Open Calendar</Link>}<Link href="/command-center" className="text-xs underline text-primary">Back to Today</Link></div>
  </section>;
}
