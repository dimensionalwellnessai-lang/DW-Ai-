import {describe,it,expect} from "vitest";
import {QueryClient} from "@tanstack/react-query";
import {lifeProjectionKeys} from "./life-cache";
import {reconcileAccountCache} from "./auth-cache";

describe("Life OS source changes",()=>{
  it.each(["/api/goals/g","/api/projects/p","/api/tasks/t","/api/habits/h/log","/api/plans/p/milestones/m","/api/calendar/e","/api/routines/r","/api/life-system/projects/p","/api/life-os/calendar/refresh"])("refreshes canonical projections after %s",path=>{
    expect(lifeProjectionKeys("PATCH",path)).toEqual(expect.arrayContaining(["/api/operating-cycle","/api/transitions","/api/today"]));
  });
  it("does not refresh projections on read-only actions",()=>{
    for(const path of ["/api/knowledge/search","/api/operating-cycle/adjust-day","/api/life-os/preview"])expect(lifeProjectionKeys("POST",path)).toEqual([]);
    expect(lifeProjectionKeys("GET","/api/operating-cycle")).toEqual([]);
    expect(lifeProjectionKeys("PUT","/api/life-os/together")).toEqual([]);
  });
  it("refreshes execution and support without auto-performing any work",()=>{
    expect(lifeProjectionKeys("POST","/api/execution/jobs/id/command")).toContain("/api/execution");
    expect(lifeProjectionKeys("PUT","/api/recovery/support")).toContain("/api/transitions");
    expect(lifeProjectionKeys("PUT","/api/life-os/outcome")).toContain("/api/transformation");
  });
});
describe("account cache boundary",()=>{
  it("preserves same account state and evicts old endpoint-only and scoped state on identity change",async()=>{
    const q=new QueryClient();
    q.setQueryData(["/api/auth/me"],{user:{id:"a"}});
    q.setQueryData(["/api/goals"],[{title:"private A"}]);
    q.setQueryData(["/api/operating-cycle","a","UTC"],{direction:"private A"});
    await reconcileAccountCache(q,"a");
    expect(q.getQueryData(["/api/goals"])).toBeDefined();
    await reconcileAccountCache(q,"b");
    expect(q.getQueryData(["/api/goals"])).toBeUndefined();
    expect(q.getQueryData(["/api/operating-cycle","a","UTC"])).toBeUndefined();
    expect(q.getQueryData(["/api/auth/me"])).toEqual({user:{id:"a"}});
    q.setQueryData(["/api/auth/me"],{user:{id:"b"}});
    q.setQueryData(["/api/goals"],[{title:"private B"}]);
    await reconcileAccountCache(q,null);
    expect(q.getQueryData(["/api/goals"])).toBeUndefined();
  });
});


it("refreshes weekly projections only when an explicit guided report is recorded", () => {
  expect(lifeProjectionKeys("POST", "/api/life-os/together/calendar-outcome")).toContain("/api/operating-cycle");
  expect(lifeProjectionKeys("PUT", "/api/life-os/together")).toEqual([]);
});
