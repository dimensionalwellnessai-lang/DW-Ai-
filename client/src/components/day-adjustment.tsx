import {useState} from "react";
import {useMutation} from "@tanstack/react-query";
import {Button} from "@/components/ui/button";
import {apiRequest,parseApiError} from "@/lib/queryClient";
import {dayConditions,type DayCheck,type DayAdjustment} from "@shared/day-adjustment";
export function DayAdjustmentPanel(){
  const [conditions,setConditions]=useState<DayCheck["conditions"]>([]);
  const [next,setNext]=useState("");
  const [water,setWater]=useState(false);
  const ask=useMutation({mutationFn:async()=>(await(await apiRequest("POST","/api/operating-cycle/adjust-day",{conditions,nextAction:next.trim()||undefined,waterAfter:water})).json()) as DayAdjustment&{timezone:string}});
  return <details className="rounded-lg border p-3" data-testid="day-adjustment">
    <summary className="cursor-pointer font-medium text-sm">My day changed — help me adjust</summary>
    <div className="space-y-3 mt-3">
      <p className="text-xs text-muted-foreground">Tell DW what actually changed. Review a realistic next action without automatically moving or completing anything.</p>
      <fieldset className="grid grid-cols-2 gap-2"><legend className="text-sm">What's different?</legend>{dayConditions.map(c=><label className="flex items-start gap-2 text-xs" key={c}><input type="checkbox" checked={conditions.includes(c)} onChange={e=>setConditions(v=>e.target.checked?[...v,c]:v.filter(x=>x!==c))}/>{c.replaceAll("_"," ")}</label>)}</fieldset>
      <label className="text-sm block">What do I want to do first?<input maxLength={180} className="mt-1 border rounded w-full bg-background p-2" value={next} onChange={e=>setNext(e.target.value)}/></label>
      <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={water} onChange={e=>setWater(e.target.checked)}/>Have water after my first activity</label>
      <Button size="sm" disabled={ask.isPending} onClick={()=>ask.mutate()}>Review my remaining day</Button>
      {ask.isError&&<p role="alert">{parseApiError(ask.error)}</p>}
      {ask.data&&<div role="status" className="text-sm space-y-2"><p className="font-medium">{ask.data.first}</p>{ask.data.guidance.map((g,i)=><p key={i}>{g}</p>)}<p>{ask.data.nextCommitment?"Next saved commitment: "+ask.data.nextCommitment.title+" · "+new Date(ask.data.nextCommitment.start).toLocaleTimeString([],{timeZone:ask.data.timezone,hour:"numeric",minute:"2-digit"}):"No unresolved timed item visible."}</p><p className="text-xs">Your calendar and completion records are unchanged.</p></div>}
    </div>
  </details>;
}
