/** Trusted deployment gateway contract, not a claim of direct vendor access.
 * No user-provided URL, tokens, private account snapshot or mutation capability.
 * The deployment must explicitly attest zero-cost read/draft-only operation. */
import { createHash,createHmac,randomUUID,timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { executionProviders,executionOperations,type AssignmentSpec,type ExecutionProvider } from "@shared/execution";
export type ExternalJob={id:string;ownerId:string;digest:string;spec:AssignmentSpec};
export type GatewayState={state:"ready"|"not_connected"|"pending"|"running"|"complete"|"failed"|"cancelled"|"not_found";receiptId?:string;artifactSha256?:string;operations?:string[]};
export type GatewayArtifact={text:string;sha256:string;receiptId:string};
export interface ExecutionGateway {
  available(provider:ExecutionProvider):boolean;
  connection(job:ExternalJob):Promise<GatewayState>;
  dispatch(job:ExternalJob):Promise<GatewayState>;
  poll(job:ExternalJob):Promise<GatewayState>;
  cancel(job:ExternalJob):Promise<GatewayState>;
  artifact(job:ExternalJob):Promise<GatewayArtifact>;
}
export const sha256=(text:string)=>createHash("sha256").update(text,"utf8").digest("hex");
const LIMIT=256*1024,hex=z.string().regex(/^[0-9a-f]{64}$/);
const envelope=z.object({jobId:z.string().uuid(),digest:hex,provider:z.enum(executionProviders),ownerRef:hex,
  zeroCost:z.literal(true),published:z.literal(false),deployed:z.literal(false),externalWrites:z.literal(false)}).strict();
const stateSchema=envelope.extend({state:z.enum(["ready","not_connected","pending","running","complete","failed","cancelled","not_found"]),receiptId:z.string().min(1).max(200).optional(),artifactSha256:hex.optional(),operations:z.array(z.enum(executionOperations)).max(20).optional()}).strict();
const artifactSchema=envelope.extend({text:z.string().min(1).max(40000),sha256:hex,receiptId:z.string().min(1).max(200)}).strict();
function config(){
  const raw=process.env.DW_EXECUTION_GATEWAY_ORIGIN,key=process.env.DW_EXECUTION_GATEWAY_KEY;
  if(process.env.DW_EXECUTION_GATEWAY_ENABLED!=="true"||process.env.DW_EXECUTION_GATEWAY_ZERO_COST!=="true"||!raw||!key||!/^[a-f\d]{64}$/i.test(key))return null;
  try{const u=new URL(raw);if(u.protocol!=="https:"||u.username||u.password||u.pathname!=="/"||u.search||u.hash)return null;
    const providers=new Set((process.env.DW_EXECUTION_GATEWAY_PROVIDERS??"").split(",").map(x=>x.trim()).filter(x=>x!=="dw_local"));
    return {url:new URL("/v1/dw-execution/step",u).toString(),key:Buffer.from(key,"hex"),providers};
  }catch{return null;}
}
const mac=(key:Buffer,value:string)=>createHmac("sha256",key).update(value).digest("hex");
function safeEqual(a:string,b:string){return /^[a-f\d]{64}$/i.test(a)&&timingSafeEqual(Buffer.from(a,"hex"),Buffer.from(b,"hex"));}
async function boundedText(response:Response){
  const length=Number(response.headers.get("content-length"));if(length>LIMIT)throw Error("Gateway response too large");
  if(!response.body)throw Error("Gateway response absent");
  const reader=response.body.getReader();const chunks:Uint8Array[]=[];let size=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>LIMIT){await reader.cancel();throw Error("Gateway response too large");}chunks.push(value);}}finally{reader.releaseLock();}
  return Buffer.concat(chunks).toString("utf8");
}
export function makeExecutionGateway(send=fetch):ExecutionGateway{
  async function call(job:ExternalJob,action:"connection"|"dispatch"|"poll"|"cancel"|"artifact"){
    const c=config();if(!c||!c.providers.has(job.spec.provider)||job.spec.provider==="dw_local")throw Error("Gateway not configured");
    const nonce=randomUUID(),at=new Date().toISOString(),ownerRef=mac(c.key,"owner:"+job.ownerId);
    const request={version:1,action,nonce,at,jobId:job.id,digest:job.digest,ownerRef,provider:job.spec.provider,operation:job.spec.operation,idempotencyKey:job.id,
      constraints:{maxCredits:0,publish:false,deploy:false,externalWrites:false},
      ...(action==="dispatch"?{approvedPayload:{title:job.spec.title,brief:job.spec.brief}}:{})};
    const body=JSON.stringify(request);
    const res=await send(c.url,{method:"POST",headers:{"Content-Type":"application/json","X-DW-Nonce":nonce,"X-DW-Signature":mac(c.key,"request-v1\n"+nonce+"\n"+body)},body,redirect:"error",signal:AbortSignal.timeout(10000)});
    if(!res.ok)throw Error("Gateway unavailable");
    const raw=await boundedText(res),signature=res.headers.get("X-DW-Signature")??"";
    if(!safeEqual(signature,mac(c.key,"response-v1\n"+nonce+"\n"+raw)))throw Error("Gateway response signature invalid");
    const parsed=(action==="artifact"?artifactSchema:stateSchema).parse(JSON.parse(raw));
    if(parsed.jobId!==job.id||parsed.digest!==job.digest||parsed.provider!==job.spec.provider||parsed.ownerRef!==ownerRef)throw Error("Gateway response identity mismatch");
    return parsed;
  }
  return {
    available(provider){return provider==="dw_local"||!!config()?.providers.has(provider);},
    async connection(job){return stateSchema.parse(await call(job,"connection"));},
    async dispatch(job){return stateSchema.parse(await call(job,"dispatch"));},
    async poll(job){return stateSchema.parse(await call(job,"poll"));},
    async cancel(job){return stateSchema.parse(await call(job,"cancel"));},
    async artifact(job){const r=artifactSchema.parse(await call(job,"artifact"));if(sha256(r.text)!==r.sha256)throw Error("Artifact checksum mismatch");return r;}
  };
}
