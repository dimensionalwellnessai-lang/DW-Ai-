import { describe, expect, it } from "vitest";
import { attachTransformation,buildProactiveReview,dueReviewKinds,reviewMessage } from "@shared/operating-cycle-proactive";
import type { CycleInput } from "@shared/operating-cycle";
const zone="America/Los_Angeles";
const time=(iso:string)=>Date.parse(iso);
const empty=():CycleInput=>({pillars:[],goals:[],projects:[],lifeProjects:[],insights:[],followups:[],tasks:[],events:[],blocks:[],habits:[],habitLogs:[]});
describe("background headquarters reviews",()=>{
  it("uses local dates across the DST transition and distinguishes due today from overdue",()=>{
    const input=empty();
    input.tasks=[
      {id:"past",title:"Past due",dueDate:"2026-03-07"},
      {id:"today",title:"Due today",dueDate:"2026-03-08"},
      {id:"done",title:"Done",dueDate:"2026-03-07",isCompleted:true},
      {id:"late",title:"Late",scheduledStart:"2026-03-08T15:00:00Z",scheduledEnd:"2026-03-08T15:30:00Z"},
    ];
    input.habits=[{id:"h",title:"Read daily",frequency:"daily"},{id:"h2",title:"Stretch",frequency:"daily"}];
    input.habitLogs=[{habitId:"h",completedAt:"2026-03-08T10:00:00Z"}];
    input.events=[{id:"tomorrow",title:"Tomorrow",startTime:"2026-03-09T15:00:00Z",endTime:"2026-03-09T16:00:00Z"}];
    const now=time("2026-03-08T16:00:00Z"), review=buildProactiveReview(input,now,zone);
    expect(review.dateKey).toBe("2026-03-08");
    expect(review.overdueTasks.map(t=>t.id)).toEqual(["past","late"]);
    expect(review.dailyHabitsLoggedToday).toBe(1);
    expect(review.dailyHabits).toBe(2);
    expect(review.tomorrowAgendaCount).toBe(1);
    expect(reviewMessage("evening",review).body).toContain("marked done");
    expect(dueReviewKinds(review,now,{},true)).toEqual(["morning"]);
    expect(dueReviewKinds(review,time("2026-03-08T22:00:00Z"),{},true)).toEqual(["attention"]);
    expect(dueReviewKinds(review,time("2026-03-09T04:00:00Z"),{},true)).toEqual(["evening"]);
  });
  it("respects opt-outs and midnight-spanning quiet hours",()=>{
    const input=empty();input.tasks=[{id:"t",title:"Past due",dueDate:"2026-03-07"}];
    const now=time("2026-03-08T16:00:00Z"),review=buildProactiveReview(input,now,zone);
    expect(dueReviewKinds(review,now,{accountabilityEnabled:false},true)).toEqual([]);
    expect(dueReviewKinds(review,now,{morningBriefingEnabled:false},true)).toEqual([]);
    expect(dueReviewKinds(review,now,{quietHoursEnabled:true,quietHoursStart:"22:00",quietHoursEnd:"10:00"},true)).toEqual([]);
    expect(dueReviewKinds(review,time("2026-03-09T06:00:00Z"),{quietHoursEnabled:true},true)).toEqual([]);
    expect(dueReviewKinds(review,time("2026-03-08T22:00:00Z"),{},false)).toEqual([]);
    expect(dueReviewKinds(review,time("2026-03-09T04:00:00Z"),{eveningSummaryEnabled:false},true)).toEqual([]);
  });
  it("does not invent work for blank accounts; tomorrow's saved agenda is enough for a check-in",()=>{
    const now=time("2026-03-08T16:00:00Z");
    expect(dueReviewKinds(buildProactiveReview(empty(),now,zone),now,{},true)).toEqual([]);
    const input=empty();input.events=[{id:"tomorrow",title:"Meeting",startTime:"2026-03-09T15:00:00Z",endTime:"2026-03-09T16:00:00Z"}];
    const review=buildProactiveReview(input,now,zone);
    expect(review.hasSavedWork).toBe(true);
    expect(review.tomorrowAgendaCount).toBe(1);
  });
});

it("keeps a quiet return path and honors quiet hours for transition cues",()=>{
 const now=Date.parse("2026-12-27T12:00:00Z")
 const review=buildProactiveReview(empty(),now,"UTC")
 review.hasSavedWork=true
 review.journey={position:0,total:3,away:false,slot:new Date(now+1200000).toISOString()}
 expect(dueReviewKinds(review,now,{},true)).toEqual(["transition"])
 expect(dueReviewKinds(review,now,{quietHoursEnabled:true,quietHoursStart:"11:00",quietHoursEnd:"13:00"},true)).toEqual([])
 review.journey.away=true
 expect(dueReviewKinds(review,now,{},true)).toEqual(["morning"])
 expect(dueReviewKinds(review,now+9*3600000,{},true)).toEqual([])
})

it("reviews a guided curriculum even on an otherwise empty schedule without advancing it",()=>{
 const now=time("2026-12-27T09:00:00Z");
 const review=buildProactiveReview(empty(),now,"UTC");
 attachTransformation(review,{status:"active",completedDays:1});
 expect(review.transformation).toMatchObject({completedDays:1,nextDay:2});
 expect(dueReviewKinds(review,now,{},true)).toEqual(["morning"]);
 expect(reviewMessage("morning",review).body).toContain("Becoming Me: Day 2");
 expect(dueReviewKinds(review,now,{quietHoursEnabled:true,quietHoursStart:"08:00",quietHoursEnd:"10:00"},true)).toEqual([]);
 const paused=buildProactiveReview(empty(),now,"UTC");
 attachTransformation(paused,{status:"paused",completedDays:1});
 expect(dueReviewKinds(paused,now,{},true)).toEqual([]);
});
it("leaves a booked practice's transition cues to the existing task reminder scheduler",()=>{
 const now=time("2026-12-27T12:00:00Z");
 const review=buildProactiveReview(empty(),now,"UTC");
 review.hasSavedWork=true;
 review.journey={position:0,total:3,away:false,booked:true,slot:new Date(now+1200000).toISOString()};
 expect(dueReviewKinds(review,now,{},true)).not.toContain("transition");
 review.journey.booked=false;
 expect(dueReviewKinds(review,now,{},true)).toEqual(["transition"]);
});

it("includes upcoming verified activity preparation in the existing briefing and identifies failed source refresh",()=>{
 const now=time("2026-12-27T16:00:00Z"),input=empty();
 input.externalCalendar={capturedAt:new Date(now).toISOString(),coverageStart:new Date(now-86400000).toISOString(),coverageEnd:new Date(now+86400000*2).toISOString(),stale:false,sources:["Life"],eventCount:1,assistantOnly:0,live:true};
 input.events=[{id:"ext",title:"Leave for work",startTime:new Date(now+3600000).toISOString(),endTime:new Date(now+7200000).toISOString(),external:true}];
 const review=buildProactiveReview(input,now,zone);expect(reviewMessage("morning",review).body).toContain("Leave for work");expect(reviewMessage("morning",review).body).toContain("Save your place");
 input.externalCalendar.stale=true;
 const stale=buildProactiveReview(input,now,zone);expect(stale.nextActivity).toBeUndefined();expect(reviewMessage("morning",stale).body).toContain("Calendar needs refresh");
});
