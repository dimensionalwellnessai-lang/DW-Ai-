import {z} from "zod";
import type {CycleAgendaItem} from "./operating-cycle";
export const dayConditions=["late","early","poor_sleep","low_energy","overwhelmed","changed_priority","missed_activity","unexpected_appointment","financial_limit","missing_ingredients","limited_equipment","running_late","offline","interrupted","rest","spontaneous","solitude","social","distracted"] as const;
export const dayCheckSchema=z.object({conditions:z.array(z.enum(dayConditions)).max(dayConditions.length),nextAction:z.string().trim().max(180).optional(),waterAfter:z.boolean().optional()}).strict();
export type DayCheck=z.infer<typeof dayCheckSchema>;
export type DayAdjustment={first:string;guidance:string[];nextCommitment:Pick<CycleAgendaItem,"id"|"title"|"start"|"kind"|"taskId"|"calendarEventId"|"calendarSource"|"external">|null;uncertain:boolean;unchanged:true};
export function adjustDay(check:DayCheck,items:CycleAgendaItem[],now:number,uncertain=false):DayAdjustment{
  const c=new Set(check.conditions);
  const next=items.filter(i=>!i.completed&&!i.allDay&&Date.parse(i.end)>now).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start))[0];
  const first=check.nextAction?check.nextAction:c.has("rest")||c.has("poor_sleep")||c.has("low_energy")?"Take a brief reset at your own pace.":c.has("running_late")||c.has("late")?"Check your earliest time-sensitive commitment before adding anything.":"Choose one useful action, or keep the time unstructured.";
  const guidance:string[]=[];
  if(check.waterAfter)guidance.push("Then have water, as you requested.");
  if(c.has("poor_sleep")||c.has("low_energy")||c.has("overwhelmed")||c.has("rest"))guidance.push("Keep the rest of the plan light; use a shorter version of optional activities or rest. Do not try to make up every missed block.");
  if(c.has("late")||c.has("early")||c.has("running_late")||c.has("unexpected_appointment"))guidance.push("Protect existing time-sensitive commitments and preparation or travel time. Check conflicts before rearranging optional items.");
  if(c.has("financial_limit")||c.has("missing_ingredients")||c.has("limited_equipment"))guidance.push("Use what you already have. Choose a no-purchase alternative and check restrictions or equipment before changing the activity.");
  if(c.has("missed_activity")||c.has("interrupted")||c.has("distracted")||c.has("offline"))guidance.push("Resume from the last confirmed step; do not count elapsed time or missed schedule slots as completion.");
  if(c.has("solitude"))guidance.push("Keep personal time protected and avoid adding social or productivity demands. Quiet mode is separate and can be chosen explicitly.");
  if(c.has("changed_priority")||c.has("spontaneous")||c.has("social"))guidance.push("Review what you want to keep, postpone, or decline. Unstructured time is valid.");
  if(uncertain)guidance.push("Some schedule evidence is missing or stale. Confirm commitments before treating time as free.");
  return {first,guidance,nextCommitment:next?{
    id:next.id,title:next.title,start:next.start,kind:next.kind,
    ...(next.calendarEventId ? {calendarEventId:next.calendarEventId} : {}),
    ...(next.calendarSource ? {calendarSource:next.calendarSource} : {}),
    ...(next.external ? {external:true} : {}),
    ...(!next.external && next.taskId ? {taskId:next.taskId} : {}),
  }:null,uncertain,unchanged:true};
}
// Conservative interpretation of explicitly reported readiness. No medical or
// emotional estimates; no plan changes from a disclosure alone.
export function dayCheckFromMessage(message:string):DayCheck|null{
  const t=message.toLowerCase().replace(/[’]/g,"'");
  if(!/\b(?:just woke up|woke up (?:late|early|later)|overslept|adjust (?:my |the )?(?:day|morning)|replan (?:my |the )?day|running late)\b/.test(t))return null;
  const conditions:DayCheck["conditions"]=[];
  if(/overslept|woke up (?:late|later)|running late/.test(t))conditions.push("late");
  if(/woke up early/.test(t))conditions.push("early");
  if(/off and on|interrupted sleep|slept poorly|didn't sleep well|broken sleep/.test(t))conditions.push("poor_sleep");
  if(/low energy|exhausted|very tired/.test(t))conditions.push("low_energy");
  if(/overwhelmed/.test(t))conditions.push("overwhelmed");
  if(/by myself|to myself|be alone|solitude/.test(t))conditions.push("solitude");
  if(/no money|can't afford|zero budget/.test(t))conditions.push("financial_limit");
  if(/running late/.test(t))conditions.push("running_late");
  const nextAction=/\b(?:about to (?:get in|take)|going to (?:take|get in)|want to (?:take|get in)|shower (?:first|now)|take a shower now)\b[^.!?]{0,35}\bshower\b|\bshower (?:first|now)\b/.test(t)?"Take your shower first, as you planned.":undefined;
  const waterAfter=!!nextAction&&/\b(?:water (?:after|when)|(?:haven't had|haven't|didn't have|did not have|not had) (?:my |any )?water|drink water after)\b/.test(t);
  return {conditions,nextAction,waterAfter};
}
