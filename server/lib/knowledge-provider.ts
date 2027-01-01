/** Fixed-origin, selected-record, read-only integrations. No paid/model endpoints,
 * provider mutation, arbitrary URL retrieval, external following or attachment download. */
import { createCipheriv,createDecipheriv,createHash,randomBytes } from "node:crypto";
import { z } from "zod";
import { sourceSelector,type SourceSelector,type ConnectedProvider,type Snapshot } from "@shared/knowledge";
export class KnowledgeProviderError extends Error {}
const fail=(m:string):never=>{throw new KnowledgeProviderError(m);};
const MAX_BYTES=512*1024,MAX_TEXT=40000;
export const knowledgeOAuthPath="/api/knowledge/connect";
export const googleScope={google_drive:"https://www.googleapis.com/auth/drive.readonly",gmail:"https://www.googleapis.com/auth/gmail.readonly"} as const;
export const hashText=(s:string)=>createHash("sha256").update(s,"utf8").digest("hex");
export const snapshotHash=(title:string,text:string)=>hashText(JSON.stringify([title,text]));
function config(){
  const e=process.env;
  if(e.DW_KNOWLEDGE_ENABLED!=="true"||e.DW_KNOWLEDGE_ZERO_COST!=="true"||!/^[a-f\d]{64}$/i.test(e.DW_KNOWLEDGE_KEY??""))return null;
  return {key:Buffer.from(e.DW_KNOWLEDGE_KEY!,"hex")};
}
export function googleKnowledgeConfig(provider:"google_drive"|"gmail"){
  const c=config(),e=process.env;
  if(!c||!e.DW_GOOGLE_CLIENT_ID||!e.DW_GOOGLE_CLIENT_SECRET||!/^https:\/\/[a-z0-9.-]+$/i.test(e.DW_PUBLIC_ORIGIN??""))return null;
  return {...c,client_id:e.DW_GOOGLE_CLIENT_ID,client_secret:e.DW_GOOGLE_CLIENT_SECRET,redirect_uri:e.DW_PUBLIC_ORIGIN+knowledgeOAuthPath+"/"+provider+"/callback",scope:googleScope[provider]};
}
export function knowledgeProviderAvailable(provider:ConnectedProvider){return provider==="github"?!!config():!!googleKnowledgeConfig(provider);}
export function sealKnowledgeCredential(userId:string,provider:ConnectedProvider,token:string){
  const c=config();if(!c)fail("Selected-source connectors are not configured.");
  const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",c!.key,iv);cipher.setAAD(Buffer.from(JSON.stringify([userId,provider,"knowledge-v1"])));
  return [iv,Buffer.concat([cipher.update(token,"utf8"),cipher.final()]),cipher.getAuthTag()].map(b=>b.toString("base64url")).join(".");
}
export function unsealKnowledgeCredential(userId:string,provider:ConnectedProvider,secret:string){
  const c=config();if(!c)fail("Selected-source connectors are not configured.");
  const [iv,body,tag]=secret.split(".").map(v=>Buffer.from(v,"base64url"));if(!iv||iv.length!==12||!tag||tag.length!==16||!body)fail("Credential could not be read.");
  const decipher=createDecipheriv("aes-256-gcm",c!.key,iv);decipher.setAAD(Buffer.from(JSON.stringify([userId,provider,"knowledge-v1"])));decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body),decipher.final()]).toString("utf8");
}
async function bounded(response:Response,max=MAX_BYTES){
  if(!response.ok)fail(response.status===401||response.status===403?"Source permission could not be verified. Reconnect and check access.":response.status===404?"The selected record is unavailable; the last saved version is retained.":response.status===429?"Provider rate limit reached. A later refresh will retry.":"Selected source could not be read.");
  const length=Number(response.headers.get("content-length"));if(length>max)fail("Source exceeds the supported read size. Select a smaller record or import an excerpt.");
  if(!response.body)fail("Source returned no readable content.");
  const r=response.body!.getReader(),chunks:Uint8Array[]=[];let count=0;
  try{for(;;){const next=await r.read();if(next.done)break;count+=next.value.byteLength;if(count>max){await r.cancel();fail("Source exceeds the supported read size. Select a smaller record or import an excerpt.");}chunks.push(next.value);}}
  finally{r.releaseLock();}
  return Buffer.concat(chunks).toString("utf8");
}
function json(text:string){try{return JSON.parse(text);}catch{fail("Provider returned an unreadable response.");}}
const tokenSchema=z.object({access_token:z.string().min(1).max(8192),refresh_token:z.string().min(1).max(8192).optional(),scope:z.string().optional()});
export async function exchangeKnowledgeGoogleToken(provider:"google_drive"|"gmail",fields:Record<string,string>,send=fetch,initial=false){
  const c=googleKnowledgeConfig(provider);if(!c)fail("Google connector is not configured.");
  const response=await send("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({client_id:c!.client_id,client_secret:c!.client_secret,...fields}),redirect:"error",signal:AbortSignal.timeout(8000)});
  const token=tokenSchema.parse(json(await bounded(response,64*1024)));
  if((initial||token.scope!==undefined)&&!token.scope?.split(/\s+/).includes(c!.scope))fail("The required read-only permission was not granted.");
  if(initial&&!token.refresh_token)fail("Offline read permission was not granted. Reconnect explicitly.");
  return token;
}
async function get(url:string,secret:string,send:typeof fetch,github=false){
  return send(url,{method:"GET",headers:{Authorization:"Bearer "+secret,Accept:github?"application/vnd.github+json":"application/json",...(github?{"X-GitHub-Api-Version":"2022-11-28"}:{})},redirect:"error",signal:AbortSignal.timeout(8000)});
}
const cleanText=(t:string)=>t.replace(/\u0000/g,"").trim();
function receipt(title:string,content:string,now:number,limitations:string,sourceVersion?:string,url?:string):Snapshot{
  const text=cleanText(content),name=title.trim().slice(0,200);
  if(!name||!text)fail("No readable selected content returned.");
  if(text.length>MAX_TEXT)fail("Source text exceeds 40,000 characters. Select a smaller record or import an excerpt.");
  return {title:name,text,sha256:snapshotHash(name,text),capturedAt:new Date(now).toISOString(),limitations,...(sourceVersion?{sourceVersion:sourceVersion.slice(0,500)}:{}),...(url?{url}:{})};
}
export function manualSnapshot(title:string,text:string,now:number){return receipt(title,text,now,"Owner-supplied private snapshot. Not a live external read or verified factual claim.");}
const driveMeta=z.object({id:z.string(),name:z.string(),mimeType:z.string(),modifiedTime:z.string().optional(),version:z.string().optional(),trashed:z.boolean().optional(),size:z.string().optional()});
const githubIssue=z.object({number:z.number(),title:z.string(),body:z.string().nullable().optional(),state:z.string(),updated_at:z.string(),html_url:z.string().optional(),pull_request:z.unknown().optional()});
const githubFile=z.object({type:z.literal("file"),path:z.string(),encoding:z.literal("base64"),content:z.string(),sha:z.string().regex(/^[a-f0-9]{40}$/),size:z.number().int().nonnegative()});
function decodeBase64(raw:string,url=false){const encoded=raw.replace(/\s/g,"");if(!/^[A-Za-z0-9+/_-]*={0,2}$/.test(encoded))fail("Invalid source encoding.");return Buffer.from(encoded,url?"base64url":"base64").toString("utf8");}
type GmailPart={mimeType?:string;filename?:string;body?:{data?:string;attachmentId?:string};headers?:{name:string;value:string}[];parts?:GmailPart[]};
const plainParts=(part:GmailPart|undefined,depth=0):string[]=>{
  if(!part||depth>8)return [];
  if(part.filename||part.body?.attachmentId)return [];
  if(part.mimeType==="text/plain"&&part.body?.data)return [decodeBase64(part.body.data,true)];
  return (part.parts??[]).slice(0,100).flatMap(p=>plainParts(p,depth+1));
};
const headers=z.array(z.object({name:z.string(),value:z.string()})).optional();
const partSchema:z.ZodType<GmailPart>=z.lazy(()=>z.object({mimeType:z.string().optional(),filename:z.string().optional(),body:z.object({data:z.string().optional(),attachmentId:z.string().optional()}).optional(),headers,parts:z.array(partSchema).max(100).optional()}));
const gmailThread=z.object({id:z.string(),historyId:z.string().optional(),messages:z.array(z.object({id:z.string(),threadId:z.string(),snippet:z.string().optional(),payload:partSchema.optional()})).min(1).max(50)});
export async function readSelectedSource(userId:string,raw:SourceSelector,sealed:string,now=Date.now(),send=fetch):Promise<Snapshot>{
  const selector=sourceSelector.parse(raw),provider=selector.provider;
  if(provider==="manual")fail("Manual snapshots are updated by the owner.");
  if(!knowledgeProviderAvailable(provider as ConnectedProvider))fail("The read-only connector is not configured.");
  let token=unsealKnowledgeCredential(userId,provider as ConnectedProvider,sealed);
  if(provider==="google_drive"||provider==="gmail")token=(await exchangeKnowledgeGoogleToken(provider,{grant_type:"refresh_token",refresh_token:token},send)).access_token;
  if(selector.provider==="google_drive"){
    const root="https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(selector.fileId);
    const query=new URLSearchParams({fields:"id,name,mimeType,modifiedTime,version,trashed,size"});
    const meta=driveMeta.parse(json(await bounded(await get(root+"?"+query,token,send))));
    if(meta.id!==selector.fileId||meta.trashed)fail("Selected file identity or availability could not be verified.");
    const native=meta.mimeType==="application/vnd.google-apps.document";
    if(!native&&!["text/plain","text/markdown","text/csv","application/json"].includes(meta.mimeType))fail("Only selected Google Docs and plain-text files are supported. Import an approved excerpt of other files.");
    if(meta.size&&Number(meta.size)>MAX_BYTES)fail("Source exceeds the supported read size.");
    const path=native?root+"/export?mimeType=text%2Fplain":root+"?alt=media";
    const text=await bounded(await get(path,token,send));
    // Re-read metadata to avoid verifying a torn document if it changed while fetching.
    const after=driveMeta.parse(json(await bounded(await get(root+"?"+query,token,send))));
    if(after.id!==meta.id||after.trashed||after.name!==meta.name||after.mimeType!==meta.mimeType||after.modifiedTime!==meta.modifiedTime||after.version!==meta.version||(!meta.version&&!meta.modifiedTime))fail("The source changed or version could not be verified during read. Refresh again.");
    return receipt(meta.name,text,now,"Read-only selected file; no attachments, images, edits or generated interpretation.",meta.version??meta.modifiedTime,(native?"https://docs.google.com/document/d/":"https://drive.google.com/open?id=")+encodeURIComponent(meta.id)+(native?"/edit":""));
  }
  if(selector.provider==="gmail"){
    const root="https://gmail.googleapis.com/gmail/v1/users/me/threads/"+encodeURIComponent(selector.threadId)+"?format=full";
    const thread=gmailThread.parse(json(await bounded(await get(root,token,send))));
    if(thread.id!==selector.threadId||thread.messages.some(m=>m.threadId!==selector.threadId))fail("Selected thread identity could not be verified.");
    const h=(p:GmailPart|undefined,name:string)=>p?.headers?.find(h=>h.name.toLowerCase()===name.toLowerCase())?.value??"";
    const title=h(thread.messages[0].payload,"Subject")||"Selected email thread";
    const text=thread.messages.map(m=>[h(m.payload,"From"),h(m.payload,"Date"),h(m.payload,"Subject"),...((plainParts(m.payload).length?plainParts(m.payload):[m.snippet?"Available snippet (full plain text unavailable): "+m.snippet:"No inline plain text available."] ))].filter(Boolean).join("\n")).join("\n\n---\n\n");
    return receipt(title,text,now,"Selected email thread only. Inline plain text and available snippets; no attachments, HTML execution, mailbox scanning or email writes.",thread.historyId);
  }
  if(selector.provider==="github"){
    const root="https://api.github.com/repos/"+encodeURIComponent(selector.owner)+"/"+encodeURIComponent(selector.repo);
    if(selector.kind==="issue"){
      const issue=githubIssue.parse(json(await bounded(await get(root+"/issues/"+selector.number,token,send,true))));
      if(issue.number!==selector.number)fail("Issue identity mismatch.");
      const url="https://github.com/"+encodeURIComponent(selector.owner)+"/"+encodeURIComponent(selector.repo)+(issue.pull_request?"/pull/":"/issues/")+selector.number;
      return receipt(issue.title,["State: "+issue.state,"Updated: "+issue.updated_at,issue.body??"No issue body."].join("\n"),now,"Selected GitHub issue or pull request metadata/body; no comments, code changes or Copilot execution.",issue.updated_at,url);
    }
    const path=selector.path.split("/").map(encodeURIComponent).join("/");
    const data=githubFile.parse(json(await bounded(await get(root+"/contents/"+path+"?ref="+encodeURIComponent(selector.ref),token,send,true))));
    if(data.path!==selector.path||data.size>MAX_BYTES)fail("Selected file identity or size could not be verified.");
    const bytes=Buffer.from(data.content.replace(/\s/g,""),"base64");if(bytes.length!==data.size||bytes.includes(0)||createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex")!==data.sha)fail("Selected file is not supported plain text.");
    const text=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
    return receipt(selector.path,text,now,"Selected GitHub text file only. No code was executed or modified.",data.sha,"https://github.com/"+encodeURIComponent(selector.owner)+"/"+encodeURIComponent(selector.repo)+"/blob/"+encodeURIComponent(selector.ref)+"/"+path);
  }
  return fail("Unsupported selected source.");
}
