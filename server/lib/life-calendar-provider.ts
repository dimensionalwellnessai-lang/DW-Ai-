// Read-only Google Calendar adapter. No write endpoints and no implicit consent.
// API: https://developers.google.com/workspace/calendar/api/v3/reference/events/list
// API: https://developers.google.com/workspace/calendar/api/v3/reference/calendarList/list
import { createHash } from "node:crypto";
import { z } from "zod";
import { dayBounds,isTimezone,localDateMidnight } from "@shared/operating-cycle";
import { calendarSnapshotSchema,googleCalendarOccurrenceKey,type CalendarSnapshot,type CalendarMapping } from "@shared/life-os";
import { exchangeCalendarToken,unseal } from "./journey-calendar";

export const calendarReadScopes=["https://www.googleapis.com/auth/calendar.events.readonly","https://www.googleapis.com/auth/calendar.calendarlist.readonly"];
export function hasReadScopes(scope?:string){return calendarReadScopes.every(s=>scope?.split(/\s+/).includes(s));}
const listItem=z.object({id:z.string().min(1).max(300),summary:z.string().optional(),summaryOverride:z.string().optional(),primary:z.boolean().optional(),accessRole:z.enum(["reader","writer","owner","freeBusyReader","none","writerWithoutPrivateAccess"]),timeZone:z.string().optional()});
export type ReadableCalendar={id:string;title:string;primary:boolean;timezone?:string};
export async function refreshCalendarAccess(owner:string,credential:string,send=fetch){
  const token=await exchangeCalendarToken({grant_type:"refresh_token",refresh_token:unseal(owner+":life-os-events",credential)},send);
  if(token.scope&&!hasReadScopes(token.scope))throw Error("Calendar permission changed");
  return token.access_token;
}
async function pages<T>(url:string,query:Record<string,string>,token:string,item:z.ZodType<T>,send:typeof fetch,signal:AbortSignal,max:number){
  const results:T[]=[];const used=new Set<string>();let next:string|undefined;
  for(let index=0;index<20;index++){
    if(next){if(used.has(next))throw Error("Repeated calendar page");used.add(next);}
    const params=new URLSearchParams({...query,...(next?{pageToken:next}:{})});
    const response=await send(url+"?"+params,{headers:{Authorization:"Bearer "+token},redirect:"error",signal:AbortSignal.any([signal,AbortSignal.timeout(8000)])});
    if(!response.ok)throw Error("Calendar source inaccessible");
    const parsed=z.object({items:z.array(item),nextPageToken:z.string().min(1).optional()}).parse(await response.json());
    results.push(...parsed.items);if(results.length>max)throw Error("Calendar result exceeds safety bound");
    next=parsed.nextPageToken;if(!next)return results;
  }
  throw Error("Calendar pagination incomplete");
}
export async function listReadableCalendars(token:string,send=fetch,signal=AbortSignal.timeout(40000)):Promise<ReadableCalendar[]>{
  const list=await pages("https://www.googleapis.com/calendar/v3/users/me/calendarList",{minAccessRole:"reader",maxResults:"250",showHidden:"true",fields:"items(id,summary,summaryOverride,primary,accessRole,timeZone),nextPageToken"},token,listItem,send,signal,1000);
  const ids=new Set<string>();return list.filter(c=>["reader","writer","owner","writerWithoutPrivateAccess"].includes(c.accessRole)).map(c=>{
    if(ids.has(c.id))throw Error("Duplicate calendar identity");ids.add(c.id);
    return {id:c.id,title:(c.summaryOverride||c.summary||"Calendar").slice(0,300),primary:!!c.primary,timezone:c.timeZone};
  });
}
const edge=z.object({dateTime:z.string().datetime({offset:true}).optional(),date:z.string().optional(),timeZone:z.string().optional()});
const event=z.object({id:z.string().min(1).max(1024),iCalUID:z.string().optional(),summary:z.string().optional(),description:z.string().optional(),status:z.string().optional(),transparency:z.string().optional(),eventType:z.string().optional(),start:edge.optional(),end:edge.optional(),attendees:z.array(z.object({self:z.boolean().optional(),responseStatus:z.string().optional()})).optional()});
const stamp=(n:number)=>new Date(n).toISOString();
export function completeMapping(sources:string[],mapping:CalendarMapping[]){
  return mapping.length===sources.length&&mapping.length>0&&mapping.length<=30&&
    new Set(mapping.map(m=>m.source)).size===sources.length&&new Set(mapping.map(m=>m.calendarId)).size===sources.length&&
    mapping.every(m=>sources.includes(m.source)&&m.calendarId!=="primary"&&m.calendarId.length>0&&m.calendarId.length<=300);
}
export async function fetchCalendarSnapshot(token:string,mapping:CalendarMapping[],old:CalendarSnapshot,zone:string,now:number,send=fetch):Promise<CalendarSnapshot>{
  if(!completeMapping(old.sources,mapping))throw Error("Map every existing calendar");
  const signal=AbortSignal.timeout(45000);
  const listed=await listReadableCalendars(token,send,signal),byId=new Map(listed.map(c=>[c.id,c]));
  if(mapping.some(m=>!byId.has(m.calendarId)))throw Error("A selected calendar is unavailable");
  const [start]=dayBounds(now-7*86400000,zone),[,end]=dayBounds(now+90*86400000,zone);
  type SnapshotEvent = CalendarSnapshot["events"][number];
  const seen = new Map<string, SnapshotEvent & { providerKeys: string[] }>();
  const previousByProvider = new Map<string, SnapshotEvent>();
  const previousPrimary = new Map<string, string>();
  const unboundPrevious = new Map<string, SnapshotEvent[]>();
  const fingerprint = (e: SnapshotEvent) => JSON.stringify([e.calendar,e.title,Date.parse(e.start),Date.parse(e.end)]);
  for (const e of old.events) {
    const keys = e.providerKeys ?? (googleCalendarOccurrenceKey.test(e.id) ? [e.id] : []);
    for (const key of keys) previousByProvider.set(key, e);
    if (keys.length) previousPrimary.set(e.id, keys.includes(e.id) ? e.id : keys[0]);
    if (!keys.length) {
      const match = fingerprint(e);
      unboundPrevious.set(match, [...(unboundPrevious.get(match) ?? []), e]);
    }
  }
  const identities=new Set<string>();
  for(let i=0;i<mapping.length;i+=4){
    const batch=await Promise.all(mapping.slice(i,i+4).map(async m=>{
      const rows=await pages("https://www.googleapis.com/calendar/v3/calendars/"+encodeURIComponent(m.calendarId)+"/events",
        {timeMin:stamp(start),timeMax:stamp(end),singleEvents:"true",showDeleted:"false",maxResults:"2500",fields:"nextPageToken,items(id,iCalUID,summary,description,status,transparency,eventType,start,end,attendees(self,responseStatus))"},
        token,event,send,signal,4000);
      return {m,rows};
    }));
    for(const {m,rows} of batch)for(const raw of rows){
      if(raw.status==="cancelled"||raw.attendees?.some(a=>a.self&&a.responseStatus==="declined")||raw.eventType==="workingLocation")continue;
      if(!raw.start||!raw.end)throw Error("Calendar event interval missing");
      const allDay=!!raw.start.date&&!raw.start.dateTime&&!!raw.end.date&&!raw.end.dateTime;
      if(allDay&&raw.transparency==="transparent")continue; // informational all-day labels do not block the day
      const tz=byId.get(m.calendarId)?.timezone;
      if(allDay&&(!tz||!isTimezone(tz)))throw Error("All-day calendar timezone unavailable");
      const a=allDay?localDateMidnight(raw.start.date!,tz!):Date.parse(raw.start.dateTime??"");
      const b=allDay?localDateMidnight(raw.end.date!,tz!):Date.parse(raw.end.dateTime??"");
      if(!Number.isFinite(a)||!Number.isFinite(b)||b<=a)throw Error("Calendar event interval invalid");
      if(b<=start||a>=end)continue;
      const title=(raw.summary?.trim()||"Busy (details unavailable)").slice(0,300);
      const id="google:"+createHash("sha256").update(JSON.stringify([m.calendarId,raw.id])).digest("hex");
      if(identities.has(id))throw Error("Duplicate provider occurrence");identities.add(id);
      const note=m.ownerAction?raw.description?.trim():undefined;
      const description=note&&note.length>6000?note.slice(0,5930)+"\n[Source description truncated; open the original calendar for the rest.]":note;
      const existingKey=raw.iCalUID?JSON.stringify([raw.iCalUID,a,b]):id;
      const existing=seen.get(existingKey);
      const next={id,providerKeys:[id,...(existing?.providerKeys??[])],calendar:m.source,title,start:stamp(a),end:stamp(b),ownerAction:m.ownerAction,...(description?{description}:{}),...(allDay?{allDay:true}:{})};
      // An identical invitation on two selected calendars is one activity; prefer
      // the owner-facing copy and retain each provider identity for future reads.
      seen.set(existingKey, existing && (!next.ownerAction || existing.ownerAction)
        ? { ...existing, providerKeys: [...existing.providerKeys, id] }
        : next);
      if (seen.size > 2000) throw Error("Calendar exceeds supported snapshot size");
    }
  }
  const exactCounts = new Map<string, number>();
  const providerCounts = new Map<string, number>();
  const candidates = [...seen.values()].map(e => {
    const exact = fingerprint(e);
    exactCounts.set(exact, (exactCounts.get(exact) ?? 0) + 1);
    const previousIds = new Set(e.providerKeys.flatMap(key => {
      const previous = previousByProvider.get(key);
      return previous ? [previous.id] : [];
    }));
    for (const id of previousIds) providerCounts.set(id, (providerCounts.get(id) ?? 0) + 1);
    return { e, exact, previousIds };
  });
  const providerIds = new Set(candidates.map(({ e }) => e.id));
  const events = candidates.map(({ e, exact, previousIds }) => {
    // A prior invitation can split if only one calendar copy is rescheduled.
    // Keep its ID on the group containing the previous primary provider copy.
    const [previousId] = previousIds;
    const primary = previousPrimary.get(previousId);
    if (previousIds.size === 1 && (previousId === e.id || !providerIds.has(previousId)) &&
        (providerCounts.get(previousId) === 1 || (primary && e.providerKeys.includes(primary)))) {
      return { ...e, id: previousId };
    }
    const legacy = unboundPrevious.get(exact);
    if (!previousIds.size && exactCounts.get(exact) === 1 && legacy?.length === 1 && !providerIds.has(legacy[0].id)) {
      return { ...e, id: legacy[0].id };
    }
    return e;
  });
  return calendarSnapshotSchema.parse({capturedAt:stamp(now),coverageStart:stamp(start),coverageEnd:stamp(end),sources:old.sources,
    ...(mapping.some(m=>m.ownerAction)?{blockingCalendarIds:mapping.filter(m=>m.ownerAction).map(m=>m.calendarId)}:{}),events:events.sort((a,b)=>Date.parse(a.start)-Date.parse(b.start)||a.id.localeCompare(b.id))});
}
