import { afterEach,describe,expect,it,vi } from "vitest";
import { randomUUID,createHmac } from "node:crypto";
import { makeExecutionGateway,sha256,type ExternalJob } from "../lib/execution-gateway";
import { assignmentSpecSchema,parseExecutionCommand } from "@shared/execution";
const key="ab".repeat(32);
const job:ExternalJob={id:randomUUID(),ownerId:"private-owner",digest:"cd".repeat(32),spec:{provider:"gemini",operation:"analysis",title:"Public topic",brief:"Only approved instructions",priority:"normal",dependsOn:[randomUUID()]}};
function enable(){vi.stubEnv("DW_EXECUTION_GATEWAY_ENABLED","true");vi.stubEnv("DW_EXECUTION_GATEWAY_ZERO_COST","true");vi.stubEnv("DW_EXECUTION_GATEWAY_ORIGIN","https://example.test");vi.stubEnv("DW_EXECUTION_GATEWAY_KEY",key);vi.stubEnv("DW_EXECUTION_GATEWAY_PROVIDERS","gemini");}
function responder(change:Record<string,unknown>={},invalid=false){
 return vi.fn<typeof fetch>(async(url,init)=>{
   expect(url).toBe("https://example.test/v1/dw-execution/step");const b=JSON.parse(String(init?.body)),h=new Headers(init?.headers);
   expect(b.constraints).toEqual({maxCredits:0,publish:false,deploy:false,externalWrites:false});expect(JSON.stringify(b)).not.toContain(job.ownerId);expect(JSON.stringify(b)).not.toContain(job.spec.dependsOn[0]);expect(b.idempotencyKey).toBe(job.id);
   expect(b.approvedPayload).toEqual(b.action==="dispatch"?{title:job.spec.title,brief:job.spec.brief}:undefined);
   const signature=(text:string)=>createHmac("sha256",Buffer.from(key,"hex")).update(text).digest("hex");
   expect(h.get("X-DW-Signature")).toBe(signature("request-v1\n"+b.nonce+"\n"+String(init?.body)));
   const base={jobId:b.jobId,digest:b.digest,ownerRef:b.ownerRef,provider:b.provider,zeroCost:true,published:false,deployed:false,externalWrites:false};
   const result=JSON.stringify({...base,...(b.action==="artifact"?{text:"artifact",sha256:sha256("artifact"),receiptId:"proof"}:{state:"ready",operations:["analysis"]}),...change});
   return new Response(result,{headers:{"X-DW-Signature":invalid?"00".repeat(32):signature("response-v1\n"+b.nonce+"\n"+result)}});
 });
}
afterEach(()=>vi.unstubAllEnvs());
describe("DW zero-credit gateway and deterministic commands",()=>{
 it("requires explicit zero-credit config and HTTPS",async()=>{
   vi.stubEnv("DW_EXECUTION_GATEWAY_ENABLED","false");const fn=responder();expect(makeExecutionGateway(fn).available("gemini")).toBe(false);await expect(makeExecutionGateway(fn).dispatch(job)).rejects.toThrow();expect(fn).not.toHaveBeenCalled();
   enable();vi.stubEnv("DW_EXECUTION_GATEWAY_ORIGIN","http://example.test");expect(makeExecutionGateway(fn).available("gemini")).toBe(false);
 });
 it("authenticates scoped dispatch and reads checksummed artifact; rejects wrong identities/claims/signatures",async()=>{
   enable();const fn=responder(),gw=makeExecutionGateway(fn);expect(gw.available("gemini")).toBe(true);expect(gw.available("copilot")).toBe(false);
   await gw.connection(job);await gw.dispatch(job);expect((await gw.artifact(job)).text).toBe("artifact");
   await expect(makeExecutionGateway(responder({jobId:randomUUID()})).poll(job)).rejects.toThrow("identity");
   await expect(makeExecutionGateway(responder({zeroCost:false})).poll(job)).rejects.toThrow();
   await expect(makeExecutionGateway(responder({},true)).poll(job)).rejects.toThrow("signature");
   await expect(makeExecutionGateway(responder({sha256:"00".repeat(32)})).artifact(job)).rejects.toThrow("checksum");
 });
 it("only accepts narrow commands and forbids external account record payloads",()=>{
   expect(parseExecutionCommand("DW, delegate to Gemini: Analyze public claim")).toEqual({kind:"external",provider:"gemini",brief:"Analyze public claim"});
   expect(parseExecutionCommand("I want to delegate to Gemini: something")).toBeNull();expect(parseExecutionCommand("delegate to Gemini:   ")).toBeNull();
   expect(assignmentSpecSchema.safeParse({...job.spec,source:{kind:"goal",id:"private"}}).success).toBe(false);
   expect(assignmentSpecSchema.safeParse({...job.spec,operation:"schedule_action"}).success).toBe(false);
 });
});
