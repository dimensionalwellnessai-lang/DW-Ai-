import {describe,it,expect} from "vitest";
import {buildOperatingCycle,buildPlanWeek,type CycleInput} from "@shared/operating-cycle";
import {journeyView} from "@shared/transformation";
import {quietActive,quietAllows,defaultInteraction} from "@shared/support-modes";
import { guidedCalendarKey } from "@shared/guided-calendar-outcome";
const empty=():CycleInput=>({pillars:[],goals:[],projects:[],lifeProjects:[],insights:[],followups:[],tasks:[],events:[],blocks:[],habits:[],habitLogs:[]});
const now=Date.parse("2026-12-30T16:00:00Z");
const zone="America/Los_Angeles";
describe("Master Life Plan read-side evidence",()=>{
  it("uses real records, not a fictional default week",()=>{
    const s=buildOperatingCycle(empty(),now,zone);
    expect(s.week).toMatchObject({startDate:"2026-12-28",endDate:"2027-01-03",scheduledOccurrences:0,habitDaysLogged:0,milestonesCompleted:0});
    expect(s.totals).toEqual({activeGoals:0,activeProjects:0,activeHabits:0});
  });
  it("keeps dated outcomes separate from undated task status, deduplicates mirrored work and habit-days",()=>{
    const input=empty();
    input.goals=[{id:"g",title:"Read",progress:0},{id:"done",title:"Prior",progress:100}];
    input.projects=[{id:"p",name:"Project",status:"active"}];
    input.habits=[{id:"h",title:"Read"}];
    input.habitLogs=[
      {habitId:"h",completedAt:"2026-12-28T16:00:00Z"},{habitId:"h",completedAt:"2026-12-28T18:00:00Z"},
      {habitId:"h",completedAt:"2026-12-29T17:00:00Z"},{habitId:"h",completedAt:"2026-12-31T17:00:00Z"},
      {habitId:"foreign",completedAt:"2026-12-28T16:00:00Z"},
    ];
    input.tasks=[{id:"t",title:"Draft",status:"done",scheduledStart:"2026-12-28T16:00:00Z",scheduledEnd:"2026-12-28T16:30:00Z"}];
    input.events=[{id:"e",title:"Draft",startTime:"2026-12-28T16:00:00Z",endTime:"2026-12-28T16:30:00Z",linkedType:"task",linkedId:"t"}];
    input.milestones=[
      {id:"m1",projectId:"p",title:"Completed",dueDate:null,doneAt:"2026-12-28T16:30:00Z"},
      {id:"m2",projectId:"p",title:"Due",dueDate:"2027-01-02T18:00:00Z",doneAt:null},
      {id:"m3",projectId:"p",title:"Overdue",dueDate:"2026-12-27T18:00:00Z",doneAt:null},
      {id:"m4",projectId:"foreign",title:"Not owned",dueDate:"2026-12-31T18:00:00Z",doneAt:null},
      {id:"m5",projectId:"p",title:"Next week",dueDate:"2027-01-04T18:00:00Z",doneAt:null},
    ];
    const s=buildOperatingCycle(input,now,zone);
    expect(s.week).toMatchObject({scheduledOccurrences:1,scheduledTasksMarkedDone:1,habitDaysLogged:2,milestonesCompleted:1,milestonesDue:1,milestonesOverdue:1});
    expect(s.week.milestones.map(m=>m.id).sort()).toEqual(["m1","m2","m3"]);
    expect(s.totals).toEqual({activeGoals:1,activeProjects:1,activeHabits:1});
  });
  it("flags stale calendars without claiming empty time is available",()=>{
    const s=buildPlanWeek({...empty(),externalCalendar:{capturedAt:"2026-12-24T00:00:00Z",coverageStart:"2026-12-24T00:00:00Z",coverageEnd:"2026-12-25T00:00:00Z",stale:true,sources:[],eventCount:0,assistantOnly:0}},now,zone);
    expect(s.scheduleUncertain).toBe(true);
  });
  it("shows only this week's explicit guided reports, including when the source was removed", () => {
    const input = empty();
    input.events = [
      { id: "saved-event", title: "Renamed or moved", startTime: "2026-12-30T20:00:00Z", endTime: "2026-12-30T20:30:00Z" },
      { id: "elapsed-event", title: "Unknown outcome", startTime: "2026-12-29T20:00:00Z", endTime: "2026-12-29T20:30:00Z" },
    ];
    input.guidedCalendarReports = [
      { occurrenceKey: guidedCalendarKey({ eventId: "past-event", occurrenceStart: null }), eventId: "past-event", title: "Last week", status: "completed", reportedAt: "2026-12-28T07:59:00Z" },
      { occurrenceKey: guidedCalendarKey({ eventId: "saved-event", occurrenceStart: null }), eventId: "saved-event", title: "Guided practice", status: "partial", reportedAt: "2026-12-28T08:00:00Z" },
      { occurrenceKey: guidedCalendarKey({ eventId: "removed-event", occurrenceStart: null }), eventId: "removed-event", title: "Guided reading", status: "continue_later", reportedAt: "2026-12-29T00:00:00Z" },
      { occurrenceKey: guidedCalendarKey({ eventId: "future-event", occurrenceStart: null }), eventId: "future-event", title: "Future update", status: "completed", reportedAt: "2026-12-31T20:00:00Z" },
    ];
    expect(buildPlanWeek(input, now, zone).guidedCalendarReports).toMatchObject([
      { title: "Guided reading", status: "continue_later", calendarAvailable: false, localDate: "2026-12-28" },
      { title: "Guided practice", status: "partial", calendarAvailable: true, localDate: "2026-12-28", occurrenceStart: null },
    ]);
  });
  it("preserves a historical recurring outcome when the exact occurrence is no longer in the series", () => {
    const input = empty();
    const occurrenceStart = "2026-12-28T18:00:00.000Z";
    const series = { id: "series", title: "Guided practice", startTime: "2026-12-21T18:00:00.000Z",
      endTime: "2026-12-21T18:30:00.000Z", isRecurring: true, recurrenceRule: "weekly" };
    input.events = [series];
    input.guidedCalendarReports = [{ occurrenceKey: guidedCalendarKey({ eventId: series.id, occurrenceStart }),
      eventId: series.id, title: series.title, status: "completed", reportedAt: occurrenceStart }];
    expect(buildPlanWeek(input, now, zone).guidedCalendarReports).toMatchObject([
      { calendarAvailable: true, occurrenceStart, calendarTimezone: zone, status: "completed" },
    ]);
    input.events = [{ ...series, recurrenceRule: "FREQ=WEEKLY;INTERVAL=2" }];
    expect(buildPlanWeek(input, now, zone).guidedCalendarReports).toMatchObject([
      { calendarAvailable: false, occurrenceStart, calendarTimezone: null, status: "completed" },
    ]);
  });
  it("respects local week boundaries across offset and daylight savings",()=>{
    const input=empty();
    input.habits=[{id:"h",title:"Habit"}];
    input.habitLogs=[{habitId:"h",completedAt:"2026-03-09T06:59:59Z"},{habitId:"h",completedAt:"2026-03-09T07:00:00Z"}];
    expect(buildPlanWeek(input,Date.parse("2026-03-09T06:59:59Z"),zone).habitDaysLogged).toBe(1);
    expect(buildPlanWeek(input,Date.parse("2026-03-09T07:00:00Z"),zone).habitDaysLogged).toBe(1);
  });
  it("runs seven synthetic days without inventing completion, recovery debt or post-90 lessons",()=>{
    const input=empty();input.habits=[{id:"h",title:"Practice"}];
    const monday=Date.parse("2026-12-28T16:00:00Z");
    let done=0;
    for(let day=0;day<7;day++){
      const t=monday+day*86400000;
      // User explicitly logs four days; misses two and chooses one rest day.
      if([0,1,4,6].includes(day)){input.habitLogs.push({habitId:"h",completedAt:new Date(t)});done++;}
      const s=buildOperatingCycle(input,t,zone);
      expect(s.week.habitDaysLogged).toBe(done);
      expect(s.maintenance[0].loggedToday).toBe([0,1,4,6].includes(day));
      expect(s.completedTaskCount).toBe(0);
      expect(journeyView("active",done).completedDays).toBe(done);
      if(day===3){
        const state={...defaultInteraction,quiet:{enabled:true,until:null,keepScheduleReminders:true,keepCustomReminders:false}};
        expect(quietActive(state,t)).toBe(true);
        expect(quietAllows(state,"transition",t)).toBe(true);
        expect(quietAllows(state,"custom",t)).toBe(false);
      }
    }
    expect(journeyView("completed",90).lesson).toBeNull();
  });
});
