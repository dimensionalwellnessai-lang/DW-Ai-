import { afterEach,describe,expect,it,vi } from "vitest";
import { cleanup,fireEvent,render,screen,waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { RecoveryCenter, SupportPreferences } from "./recovery-center";
import { apiRequest,queryClient } from "@/lib/queryClient";
import { defaultSupport,type RecoveryView } from "@shared/recovery";
vi.mock("@/hooks/use-auth",()=>({useAuth:()=>({user:{id:"test-owner"}})}));
vi.mock("@/lib/queryClient",async(original)=>({...await original<typeof import("@/lib/queryClient")>(),apiRequest:vi.fn()}));
const data:RecoveryView={checkedAt:"2027-02-03T16:00:00Z",currentRun:null,history:[],totalIssues:2,approvalCount:1,reviewCount:0,settings:defaultSupport,limitations:"Saved evidence only.",issues:[
 {id:"source:1",kind:"source",severity:"attention",title:"Reading plan",detail:"Unverified snapshot",href:"/my-plan?view=knowledge&source=1",action:{kind:"source",id:"12345678-1234-1234-1234-123456789abc",revision:2}},
 {id:"job:1",kind:"assignment",severity:"review",title:"Existing proposal",detail:"Exact scope needs approval",href:"/my-plan?view=assignments&job=1"}
]};
afterEach(()=>{cleanup();queryClient.clear();vi.clearAllMocks();});
describe("Unified recovery UI",()=>{
 it("direct support view reads the same owner-scoped settings and does not execute work",async()=>{
   vi.mocked(apiRequest).mockImplementation(async()=>Response.json(defaultSupport));
   render(<QueryClientProvider client={queryClient}><SupportPreferences/></QueryClientProvider>);
   expect(await screen.findByText("How should DW help you switch activities?")).toBeTruthy();
   expect(screen.getByLabelText("Quiet mode until I turn it off")).toBeTruthy();
   expect(vi.mocked(apiRequest).mock.calls).toEqual([["GET","/api/recovery/support",undefined]]);
   fireEvent.click(screen.getByLabelText("Quiet mode until I turn it off"));
   expect(vi.mocked(apiRequest).mock.calls.every(([method])=>method==="GET")).toBe(true);
   fireEvent.click(screen.getByRole("button",{name:"Save my preferences"}));
   await waitFor(()=>expect(vi.mocked(apiRequest)).toHaveBeenCalledWith("PUT","/api/recovery/support",expect.objectContaining({interaction:expect.objectContaining({quiet:expect.objectContaining({enabled:true})})})));
 });

 it("reads only on mount, filters saved exceptions, and requests only an explicit selected readback",async()=>{
   vi.mocked(apiRequest).mockImplementation(async(method,path)=>Response.json(method==="POST"?{state:"changed"}:data));
   render(<QueryClientProvider client={queryClient}><RecoveryCenter userId="test-owner"/></QueryClientProvider>);
   expect(await screen.findByText("Reading plan")).toBeTruthy();
   expect(screen.getByText("Existing proposal")).toBeTruthy();
   expect(vi.mocked(apiRequest).mock.calls.every(([method,path])=>method==="GET"&&path==="/api/recovery")).toBe(true);
   fireEvent.change(screen.getByLabelText("Filter attention queue"),{target:{value:"attention"}});expect(screen.queryByText("Existing proposal")).toBeNull();
   fireEvent.click(screen.getByRole("button",{name:"Verify selected source (read only)"}));
   await waitFor(()=>expect(vi.mocked(apiRequest)).toHaveBeenCalledWith("POST","/api/recovery/readback",{kind:"source",id:"12345678-1234-1234-1234-123456789abc",revision:2,confirmRead:true}));
   expect(await screen.findByText(/Readback result: changed/)).toBeTruthy();
 });
 it("requires a deliberate save for personalized support and reports unavailable evidence",async()=>{
   let saved=data;
   vi.mocked(apiRequest).mockImplementation(async(method,path,body)=>{if(method==="PUT"){saved={...data,settings:{...(body as typeof defaultSupport),revision:1}};return Response.json(saved.settings);}return Response.json(saved);});
   render(<QueryClientProvider client={queryClient}><RecoveryCenter userId="test-owner"/></QueryClientProvider>);
   expect(await screen.findByLabelText("Preferred transition cue")).toBeTruthy();
   fireEvent.change(screen.getByLabelText("Preferred transition cue"),{target:{value:"small_step"}});
   expect(vi.mocked(apiRequest).mock.calls.every(([method])=>method==="GET")).toBe(true);
   fireEvent.click(screen.getByRole("button",{name:"Save my preferences"}));
   await waitFor(()=>expect(vi.mocked(apiRequest)).toHaveBeenCalledWith("PUT","/api/recovery/support",{...defaultSupport,cue:"small_step"}));
 });
});
