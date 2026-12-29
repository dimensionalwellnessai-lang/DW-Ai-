import { describe,it,expect,vi } from "vitest";
import { fetchCalendarSnapshot,listReadableCalendars,completeMapping,hasReadScopes,calendarReadScopes } from "../lib/life-calendar-provider";
import { externalEvents,snapshotInfo,type CalendarSnapshot,type CalendarMapping } from "@shared/life-os";
const now=Date.parse("2027-03-13T18:00:00Z"),iso=(n:number)=>new Date(n).toISOString();
const mapping:CalendarMapping[]=[{source:"Life",calendarId:"life@example.test",ownerAction:true},{source:"HQ",calendarId:"hq@example.test",ownerAction:false}];
const old:CalendarSnapshot={capturedAt:iso(now),coverageStart:iso(now-86400000),coverageEnd:iso(now+86400000*90),sources:["Life","HQ"],events:[{id:"old-known-id",calendar:"Life",title:"Study",start:"2027-03-13T20:00:00Z",end:"2027-03-13T21:00:00Z",ownerAction:true}]};
const calendars={items:[{id:mapping[0].calendarId,summary:"Personal calendar",primary:true,accessRole:"owner",timeZone:"America/Los_Angeles"},{id:mapping[1].calendarId,summary:"HQ",accessRole:"writer",timeZone:"America/Los_Angeles"},{id:"unselected",summary:"Other",accessRole:"reader",timeZone:"UTC"}]};
const timed={id:"study",iCalUID:"study@fixture",summary:"Study",description:"Read chapter one. Bring notebook.",start:{dateTime:"2027-03-13T12:00:00-08:00"},end:{dateTime:"2027-03-13T13:00:00-08:00"}};
function provider(fail=false, changed=timed, otherEvents: typeof timed[] = []){
  return vi.fn<typeof fetch>(async(input)=>{
    const u=new URL(String(input));
    if(u.pathname.endsWith("/calendarList"))return Response.json(calendars);
    if(u.pathname.includes("life%40example.test")){
      if(u.searchParams.get("pageToken"))return Response.json({items:[{id:"all",summary:"All-day commitment",start:{date:"2027-03-14"},end:{date:"2027-03-15"}},{id:"transparent",transparency:"transparent",start:{date:"2027-03-14"},end:{date:"2027-03-15"}}]});
      return Response.json({items:[changed,...otherEvents,{id:"cancelled",status:"cancelled"},{...timed,id:"declined",attendees:[{self:true,responseStatus:"declined"}]}],nextPageToken:"next"});
    }
    if(u.pathname.includes("hq%40example.test"))return fail?new Response("",{status:403}):Response.json({items:[{...timed,id:"duplicate"},{...timed,id:"assistant",iCalUID:"assistant@fixture",summary:"Assistant work"}]});
    throw Error("Unselected calendar");
  });
}
describe("consented read-only calendar snapshots",()=>{
  it("only accepts explicit calendar mappings and exact read scopes",()=>{
    expect(completeMapping(old.sources,mapping)).toBe(true);expect(completeMapping(old.sources,mapping.slice(0,1))).toBe(false);
    expect(completeMapping(old.sources,[mapping[0],{...mapping[1],calendarId:mapping[0].calendarId}])).toBe(false);
    expect(hasReadScopes(calendarReadScopes.join(" "))).toBe(true);expect(hasReadScopes(calendarReadScopes[0])).toBe(false);
  });
  it("reads every page and selected source, preserves exact IDs, accounts for DST, never writes or imports duplicate invitations",async()=>{
    const send=provider(),result=await fetchCalendarSnapshot("token",mapping,old,"America/Los_Angeles",now,send);
    expect(result.events.map(e=>e.title).sort()).toEqual(["All-day commitment","Assistant work","Study"]);
    const study=result.events.find(e=>e.title==="Study")!;expect(study.id).toBe("old-known-id");expect(study.ownerAction).toBe(true);expect(study.description).toBe("Read chapter one. Bring notebook.");expect(result.events.find(e=>!e.ownerAction)?.description).toBeUndefined();
    const all=result.events.find(e=>e.allDay)!;expect(Date.parse(all.end)-Date.parse(all.start)).toBe(23*3600000);
    expect(result.blockingCalendarIds).toEqual([mapping[0].calendarId]);
    const profile={revision:1,bundle:{calendar:result} as any,outcomes:{}};
    expect(externalEvents(profile,[]).map(e=>e.title)).toContain("All-day commitment");expect(externalEvents(profile,[],[],true).map(e=>e.title)).toEqual(["Study"]);expect(externalEvents(profile,[],[],true)[0].description).toContain("Bring notebook.");
    expect(send.mock.calls.every(([url,opts])=>!String(url).includes("unselected")&&(!opts?.method||opts.method==="GET"))).toBe(true);
  });
  it("fails closed when a selected source is unavailable or pagination is incomplete",async()=>{
    await expect(fetchCalendarSnapshot("token",mapping,old,"America/Los_Angeles",now,provider(true))).rejects.toThrow();
    const send=vi.fn<typeof fetch>(async()=>Response.json({items:calendars.items,nextPageToken:"repeat"}));
    await expect(listReadableCalendars("token",send)).rejects.toThrow();
    expect(snapshotInfo({revision:2,bundle:{calendar:old} as any,outcomes:{},calendarSync:{generation:"g",mapping,error:"failed"}},now)?.stale).toBe(true);
  });
  it("retains the imported identity after a known occurrence moves, including when invitation copies diverge", async () => {
    const first = await fetchCalendarSnapshot("token", mapping, old, "America/Los_Angeles", now, provider());
    const original = first.events.find(e => e.id === "old-known-id")!;
    expect(original.providerKeys).toHaveLength(2);
    const moved = {
      ...timed, summary: "Study, moved",
      start: { dateTime: "2027-03-14T12:00:00-07:00" },
      end: { dateTime: "2027-03-14T13:00:00-07:00" },
    };
    const next = await fetchCalendarSnapshot("token", mapping, first, "America/Los_Angeles", now, provider(false, moved));
    expect(next.events.find(e => e.id === "old-known-id")).toMatchObject({
      title: moved.summary, start: "2027-03-14T19:00:00.000Z", ownerAction: true,
    });
    expect(next.events.find(e => e.title === "Study" && !e.ownerAction)?.id).not.toBe("old-known-id");
  });
  it("keeps distinct same-time events separate and never reuses an already bound ID by title", async () => {
    const separate = { ...timed, id: "another-study", iCalUID: "another@fixture" };
    const ambiguous = await fetchCalendarSnapshot("token", mapping, old, "America/Los_Angeles", now, provider(false, timed, [separate]));
    expect(ambiguous.events.filter(e => e.title === "Study")).toHaveLength(2);
    expect(ambiguous.events.find(e => e.id === "old-known-id")).toBeUndefined();
    const bound = await fetchCalendarSnapshot("token", mapping, old, "America/Los_Angeles", now, provider());
    const retained = await fetchCalendarSnapshot("token", mapping, bound, "America/Los_Angeles", now, provider(false, separate));
    expect(retained.events.find(e => e.title === "Study" && e.ownerAction)?.id).not.toBe("old-known-id");
  });
});
