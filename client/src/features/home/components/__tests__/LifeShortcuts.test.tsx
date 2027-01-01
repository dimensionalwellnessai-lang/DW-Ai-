import { afterEach,describe,expect,it,vi } from "vitest";
import { cleanup,render,screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { apiRequest,queryClient } from "@/lib/queryClient";
import { LifeShortcuts } from "../LifeShortcuts";
vi.mock("@/hooks/use-auth",()=>({useAuth:()=>({user:{id:"synthetic"}})}));
vi.mock("@/lib/queryClient",async(importOriginal)=>({...await importOriginal<typeof import("@/lib/queryClient")>(),apiRequest:vi.fn()}));
afterEach(()=>{cleanup();queryClient.clear();});
describe("direct dashboard shortcut access",()=>{
  it("links to the same saved sources without invoking chat or mutation and displays actual execution counts",async()=>{
    vi.mocked(apiRequest).mockImplementation(async()=>Response.json({queued:1,running:0,awaitingApproval:2,blocked:0,verifiedToday:1,needsReview:1,needsRevision:0,cancelPending:0}));
    render(<QueryClientProvider client={queryClient}><LifeShortcuts/></QueryClientProvider>);
    expect(await screen.findByText("2 awaiting approval")).toBeTruthy();
    expect(screen.getByRole("link",{name:/Schedule/}).getAttribute("href")).toBe("/my-plan?view=agenda");
    expect(screen.getByRole("link",{name:/Routines/}).getAttribute("href")).toBe("/my-plan?view=routines");
    expect(screen.getByRole("link",{name:/Workouts/}).getAttribute("href")).toBe("/my-plan?view=movement");
    expect(screen.getByRole("link",{name:/Becoming Me/}).getAttribute("href")).toBe("/my-plan?view=learning");
    expect(screen.getByRole("link",{name:/DW assignments/}).getAttribute("href")).toBe("/my-plan?view=assignments");
    expect(screen.getByRole("link",{name:/Knowledge/}).getAttribute("href")).toBe("/my-plan?view=knowledge");
    expect(screen.getByRole("link",{name:/System health/i}).getAttribute("href")).toBe("/my-plan?view=health");
    expect(screen.getByRole("link",{name:/Support preferences/}).getAttribute("href")).toBe("/my-plan?view=support");
    expect(screen.getByRole("link",{name:/Meals/}).getAttribute("href")).toBe("/meal-prep");
    expect(screen.getByRole("link",{name:/Life Blueprint/}).getAttribute("href")).toBe("/life-blueprint");
    expect(screen.getByRole("button",{name:"Do it with DW"})).toBeTruthy();
    expect(vi.mocked(apiRequest).mock.calls.every(([method,url])=>method==="GET"&&url==="/api/execution/summary")).toBe(true);
  });
});
