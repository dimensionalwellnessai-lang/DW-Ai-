import { z } from "zod";
export const knowledgeProviders=["manual","google_drive","gmail","github"] as const;
export type KnowledgeProvider=typeof knowledgeProviders[number];
export const connectedProviders=["google_drive","gmail","github"] as const;
export type ConnectedProvider=typeof connectedProviders[number];
const googleId=z.string().regex(/^[a-zA-Z0-9_-]{1,200}$/);
const repoOwner=z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9-]{0,99}$/);
const repoName=z.string().regex(/^[a-zA-Z0-9_.-]{1,100}$/).refine(s=>s!=="."&&s!=="..");
const sourcePath=z.string().min(1).max(500).refine(s=>s.split("/").every(p=>p!==""&&p!=="."&&p!==".."&&!/[\\?#\x00-\x1f]/.test(p)));
export const sourceSelector=z.union([
  z.object({provider:z.literal("manual"),key:z.string().uuid()}).strict(),
  z.object({provider:z.literal("google_drive"),fileId:googleId}).strict(),
  z.object({provider:z.literal("gmail"),threadId:googleId}).strict(),
  z.object({provider:z.literal("github"),owner:repoOwner,repo:repoName,kind:z.literal("issue"),number:z.number().int().positive().max(1000000000)}).strict(),
  z.object({provider:z.literal("github"),owner:repoOwner,repo:repoName,kind:z.literal("file"),path:sourcePath,ref:z.string().min(1).max(200).regex(/^[A-Za-z0-9_.\/-]+$/)}).strict(),
]);
export type SourceSelector=z.infer<typeof sourceSelector>;
export const sourceName=z.string().trim().min(1).max(200);
export const sourceContent=z.string().trim().min(1).max(40000);
export const knowledgeSourceSchema=z.object({selector:sourceSelector,title:sourceName,background:z.boolean(),consent:z.literal(true),content:sourceContent.optional()}).strict().superRefine((s,ctx)=>{
  if(s.selector.provider==="manual"&&(!s.content||s.background))ctx.addIssue({code:"custom",message:"Manual snapshots require text and cannot auto-sync."});
  if(s.selector.provider!=="manual"&&s.content!==undefined)ctx.addIssue({code:"custom",message:"External records require verified readback, not manually claimed content."});
});
export type KnowledgeSourceInput=z.infer<typeof knowledgeSourceSchema>;
export type Snapshot={title:string;text:string;sha256:string;capturedAt:string;sourceVersion?:string;url?:string;limitations:string};
export type KnowledgeSourceStatus="awaiting_read"|"verified"|"error"|"disconnected"|"syncing";
export type KnowledgeSource={id:string;selector:SourceSelector;title:string;background:boolean;revision:number;status:KnowledgeSourceStatus;snapshot:Omit<Snapshot,"text">|null;lastAttemptAt:string|null;lastSuccessAt:string|null;nextAttemptAt:string|null;problem:string|null;stale:boolean;sourceKey:string};
export type SourceVersion={title:string;sha256:string;capturedAt:string;sourceVersion?:string};
export const linkTarget=z.object({kind:z.enum(["goal","project","life_project","task","lesson"]),id:z.string().min(1).max(200)}).strict();
export type LinkTarget=z.infer<typeof linkTarget>;
export type KnowledgeLink={id:string;sourceId:string;target:LinkTarget;label:string;createdAt:string};
export type KnowledgeHit={id:string;kind:string;title:string;excerpt:string;href:string;freshness:"saved"|"verified"|"stale";capturedAt?:string;sha256?:string;sourceId?:string;conflict?:boolean};
export type KnowledgeResult={hits:KnowledgeHit[];matching:number;staleExcluded:number;limitations:string};
export type KnowledgeSummary={sources:number;verified:number;stale:number;blocked:number;syncing:number;changedToday:number;unknown?:boolean};
export type WorkerCheck={provider:string;operation:string;state:"unconfigured"|"not_connected"|"verified"|"unverified";checkedAt:string;limitation:string};
export const sourceProviderNames:Record<KnowledgeProvider,string>={manual:"Private manual snapshot",google_drive:"Google Drive (selected text file)",gmail:"Gmail (selected thread)",github:"GitHub (selected issue/file)"};
export function sourceStale(status:KnowledgeSourceStatus,lastSuccessAt:string|null,provider:KnowledgeProvider,now:number){
  return provider!=="manual"&&(status!=="verified"||!lastSuccessAt||now-Date.parse(lastSuccessAt)>24*3600000||Date.parse(lastSuccessAt)>now+5*60000);
}
export function knowledgeSummaryText(s:KnowledgeSummary){return s.unknown?"Knowledge sources could not be verified.":`${s.verified} verified sources, ${s.stale} stale or unverified, ${s.blocked} blocked, ${s.changedToday} updated today.`;}
export function parseKnowledgeCommand(message:string):{kind:"search";query:string}|{kind:"status"}|null{
  const m=message.trim();
  if(/^(?:dw[,!:]?\s+)?(?:knowledge status|source status|system health|recovery status|approval queue|recovery and approvals)[?.!]?$/i.test(m))return {kind:"status"};
  const match=/^(?:dw[,!:]?\s+)?(?:find in my life|find in my knowledge|search my life|search my sources)\s*:\s*([\s\S]{1,300})$/i.exec(m);
  return match&&match[1].trim()?{kind:"search",query:match[1].trim()}:null;
}
