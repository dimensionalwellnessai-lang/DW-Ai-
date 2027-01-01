import {describe,it,expect} from "vitest";
import {homeTransition,rankHomeRail,validRailPin,workAwaitingAttention} from "../home-rail-policy";
import {buildTransitionView} from "@shared/transitions";
import {journeyView} from "@shared/transformation";
import {begin,starter,change} from "@shared/together";
const now=Date.parse("2026-12-29T16:00:00Z");
const preferences={enabled:true,timeZone:"UTC",leadMinutes:15,notificationsEnabled:false};
const view=(minutes:number)=>buildTransitionView([], [{id:"e",title:"Work",startTime:new Date(now+minutes*60000).toISOString(),endTime:new Date(now+(minutes+30)*60000).toISOString()}],[],preferences,new Date(now));
const work={queued:0,running:0,awaitingApproval:1,blocked:0,verifiedToday:0,needsReview:0,needsRevision:0,cancelPending:0};
describe("home card ordering",()=>{
  it("prioritizes a verified upcoming commitment by default, not a generated reminder",()=>{
    expect(rankHomeRail({now,transitions:view(10),journey:journeyView("active",2),execution:work})[0]).toBe("transition");
  });
  it("keeps an upcoming commitment first after a current item is recorded complete", () => {
    const upcoming = view(10);
    const current = view(-10).now!;
    const transitions = {
      ...upcoming,
      now: { ...current, record: { ...current.record, status: "completed" as const } },
    };
    expect(rankHomeRail({ now, transitions, execution: work })[0]).toBe("transition");
  });
  it("respects an explicit pin even when schedule is imminent",()=>{
    expect(rankHomeRail({now,transitions:view(10),pin:"journey"})[0]).toBe("journey");
    expect(validRailPin("bad")).toBe(false);
  });
  it("prioritizes an interrupted saved session without implying completion",()=>{
    const session=begin(starter("clean"));
    expect(rankHomeRail({now,session:{revision:1,session},transitions:view(120)})[0]).toBe("resume");
    let complete=session;
    while(complete.index<complete.plan.steps.length)complete=change(complete,"done",now);
    expect(rankHomeRail({now,session:{revision:2,session:complete},pin:"resume"})).not.toContain("resume");
  });
  it("prioritizes approval, not an unverified register",()=>{
    expect(rankHomeRail({now,execution:work})[0]).toBe("work");
    expect(rankHomeRail({now,execution:{...work,unknown:true}})[0]).toBe("transition");
  });
  it("does not infer a need to catch up from paused or completed transformation",()=>{
    expect(rankHomeRail({now,journey:journeyView("paused",5)})[0]).toBe("transition");
    expect(rankHomeRail({now,journey:journeyView("completed",90)})[0]).toBe("transition");
  });
  it("offers setup ahead of an empty schedule but keeps urgent commitments actionable", () => {
    const empty = buildTransitionView([], [], [], preferences, new Date(now));
    expect(rankHomeRail({ now, transitions: empty, setupAvailable: true })[0]).toBe("setup");
    expect(rankHomeRail({ now, transitions: view(10), setupAvailable: true }).slice(0, 2)).toEqual(["transition", "setup"]);
  });
  it("offers a smaller day after a low-capacity check-in without losing a recent outcome", () => {
    const recent = view(-50);
    expect(homeTransition(recent, now)).toMatchObject({ timing: "recent", item: { sourceId: "e" } });
    expect(rankHomeRail({ now, transitions: recent, reducedCapacity: true }).slice(0, 2)).toEqual(["capacity", "transition"]);
  });
  it("does not recover a finished outcome and prefers an actual active lesson to a distant commitment", () => {
    const recent = view(-50).recent!;
    const distant = view(120);
    const transitions = { ...distant, recent: { ...recent, record: { ...recent.record, status: "rest" as const } } };
    expect(homeTransition(transitions, now)).toMatchObject({ timing: "next", imminent: false });
    expect(rankHomeRail({ now, transitions, journey: journeyView("active", 2) })[0]).toBe("journey");
  });
  it("updates the wording for a saved schedule snapshot as the current commitment passes", () => {
    const current = view(-10);
    expect(homeTransition(current, now)?.timing).toBe("now");
    expect(homeTransition(current, now + 25 * 60_000)?.timing).toBe("recent");
    expect(homeTransition(current, now + 24 * 60 * 60_000)).toBeNull();
  });
  it("counts only verified assignments that require attention", () => {
    expect(workAwaitingAttention({ ...work, queued: 2, verifiedToday: 6, needsReview: 2 })).toBe(3);
    expect(workAwaitingAttention({ ...work, unknown: true })).toBe(0);
    expect(workAwaitingAttention()).toBe(0);
  });
  it("keeps a saved meal and other personal areas behind the exact upcoming action", () => {
    const localLunch = new Date(2026, 11, 29, 12).getTime();
    const order = rankHomeRail({
      now: localLunch,
      transitions: buildTransitionView([], [{
        id: "e", title: "Exact workout", startTime: new Date(localLunch).toISOString(),
        endTime: new Date(localLunch + 900_000).toISOString(),
      }], [], preferences, new Date(localLunch)),
      areas: ["meals", "finances", "plan", "cosmic"], activeMealPlan: true, canStartTogether: true,
    });
    expect(order.slice(0, 2)).toEqual(["transition", "meals"]);
    expect(order).toEqual(expect.arrayContaining(["finances", "plan", "cosmic", "together"]));
    expect(order.filter(id => id === "meals")).toHaveLength(1);
  });
});
