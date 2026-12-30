import {adjustDay,dayCheckFromMessage,type DayCheck} from "@shared/day-adjustment";
import {agendaFor,dayBounds} from "@shared/operating-cycle";
import {db} from "../db";
import {readCycle} from "./operating-cycle-read";
import {executionTimezone} from "./execution-store";
export async function readDayAdjustment(userId:string,check:DayCheck,now=Date.now(),clientTimezone?:string){
  return db.transaction(async tx=>{
    const zone=await executionTimezone(userId,tx,clientTimezone);
    const agenda=agendaFor(await readCycle(tx,userId,now),...dayBounds(now,zone),zone);
    return {...adjustDay(check,agenda.items,now,agenda.uncertain.length>0),timezone:zone};
  },{isolationLevel:"repeatable read",accessMode:"read only"});
}
export async function dayAdjustmentReply(message:string,userId?:string){
  const check=dayCheckFromMessage(message);if(!check||!userId)return null;
  // A clear request for listening alone should not become a plan.
  if(/\b(?:just listen|no advice|without advice|i just need to vent)\b/i.test(message))return null;
  try{
    const a=await readDayAdjustment(userId,check);
    const next=a.nextCommitment? "Next saved commitment to review: "+a.nextCommitment.title+" at "+new Date(a.nextCommitment.start).toLocaleTimeString([],{timeZone:a.timezone,hour:"numeric",minute:"2-digit"})+".":"No unresolved timed commitment is visible in the saved day.";
    return [a.first,...a.guidance,next,"Nothing was marked complete or rescheduled."].join(" ");
  }catch{return "I can't confirm your saved schedule right now. "+(check.nextAction??"Take your time and check your next commitment.")+(check.waterAfter?" Have water afterward as planned.":"")+" I won't guess your calendar.";}
}
