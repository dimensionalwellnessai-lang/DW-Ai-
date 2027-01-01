import { z } from "zod";

export const executionProviders=["dw_local","perplexity","gemini","copilot","google_workspace"] as const;
export const executionOperations=["portfolio_review","source_brief","lesson_pack","content_brief","schedule_action","knowledge_brief","research","analysis","code_review","draft"] as const;
export const executionStatuses=["awaiting_approval","queued","running","waiting_external","verified","blocked","failed","cancel_requested","cancelled","declined"] as const;
export type ExecutionProvider=typeof executionProviders[number];
export type ExecutionOperation=typeof executionOperations[number];
export type ExecutionStatus=typeof executionStatuses[number];
const title=z.string().trim().min(1).max(200),brief=z.string().trim().min(1).max(8000);
const source=z.object({kind:z.enum(["goal","project","life_project","insight","task"]),id:z.string().min(1).max(200)}).strict();
const schedule=z.object({kind:z.enum(["goal","project","life_project","insight"]),id:z.string().min(1).max(200),requestId:z.string().uuid(),title,instructions:z.string().trim().min(1).max(3000),start:z.string().datetime({offset:true}),end:z.string().datetime({offset:true}),timezone:z.string().min(1).max(80)}).strict();
export const registry:Record<ExecutionProvider,readonly ExecutionOperation[]>={
  dw_local:["portfolio_review","source_brief","lesson_pack","content_brief","schedule_action","knowledge_brief"],
  perplexity:["research","draft"],gemini:["research","analysis","draft"],copilot:["code_review"],google_workspace:["draft","analysis"]
};
export const providerNames:Record<ExecutionProvider,string>={dw_local:"DW (private workspace)",perplexity:"Perplexity",gemini:"Gemini",copilot:"GitHub Copilot",google_workspace:"Google Workspace"};
export const operationNames:Record<ExecutionOperation,string>={portfolio_review:"Daily portfolio review",source_brief:"Saved project or task brief",lesson_pack:"Today's lesson and practice",content_brief:"Owner-approved content brief",schedule_action:"Schedule approved action",knowledge_brief:"Private knowledge search brief",research:"Research brief",analysis:"Analysis",code_review:"Engineering review",draft:"Private draft"};
export const assignmentSpecSchema=z.object({provider:z.enum(executionProviders),operation:z.enum(executionOperations),title,brief,
  knowledgeQuery:z.string().trim().min(1).max(300).optional(),source:source.optional(),lessonDay:z.number().int().min(1).max(90).optional(),schedule:schedule.optional(),
  priority:z.enum(["normal","high","low"]).default("normal"),dueAt:z.string().datetime({offset:true}).optional(),dependsOn:z.array(z.string().uuid()).max(8).default([])}).strict().superRefine((s,ctx)=>{
  const bad=(message:string)=>ctx.addIssue({code:"custom",message});
  if(!registry[s.provider].includes(s.operation))bad("Provider cannot perform this operation.");
  if(new Set(s.dependsOn).size!==s.dependsOn.length)bad("Duplicate dependency.");
  if(s.provider!=="dw_local"&&(s.source||s.lessonDay||s.schedule||s.knowledgeQuery))bad("External workers receive only an explicitly approved title and brief, not saved account records.");
  if(s.operation==="knowledge_brief"&&!s.knowledgeQuery)bad("Enter the exact saved-knowledge query.");
  if(s.knowledgeQuery&&s.operation!=="knowledge_brief")bad("Unexpected knowledge query.");
  if(s.operation==="source_brief"&&!s.source)bad("Select a saved source.");
  if(s.source&&s.operation!=="source_brief"&&s.operation!=="schedule_action")bad("Unexpected source.");
  if(s.lessonDay!==undefined&&!["lesson_pack","content_brief"].includes(s.operation))bad("Unexpected lesson day.");
  if(s.operation==="content_brief"&&!s.lessonDay)bad("Select an explicitly approved lesson.");
  if(s.operation==="schedule_action"&&!s.schedule)bad("Exact schedule approval is required.");
  if(s.schedule&&s.operation!=="schedule_action")bad("Unexpected schedule.");
  if(s.schedule&&s.source&&(s.source.kind!==s.schedule.kind||s.source.id!==s.schedule.id))bad("Schedule source does not match.");
});
export type AssignmentSpec=z.infer<typeof assignmentSpecSchema>;
export const terminalExecution=(s:ExecutionStatus)=>["verified","cancelled","declined","failed"].includes(s);
export type ExecutionReceipt={format:"text/plain";text:string;sha256:string;verifiedAt:string;evidence:"saved_records"|"local_write_readback"|"gateway_artifact_readback";references:{type:string;id:string}[];providerReceipt?:string;limitations:string};
export type ExecutionFeedback={decision:"accepted"|"needs_revision";note:string;recordedAt:string};
export type ExecutionSummary={queued:number;running:number;awaitingApproval:number;blocked:number;verifiedToday:number;needsReview:number;cancelPending:number;needsRevision:number;unknown?:boolean};
export type ExecutionPreferences={paused:boolean;backgroundEnabled:boolean;dailyReview:boolean;revision:number};
export type ExecutionItem={id:string;requestId:string;spec:AssignmentSpec;digest:string;status:ExecutionStatus;revision:number;approvalType:"explicit"|"standing_local"|null;approvedAt:string|null;createdAt:string;updatedAt:string;nextAttemptAt:string|null;attempts:number;problem:string|null;receipt:ExecutionReceipt|null;feedback:ExecutionFeedback|null;remoteStarted:boolean;cancelRequested:boolean};
export type ExecutionAudit={type:string;at:string;detail?:string};
export function executionSummaryText(s:ExecutionSummary){
  if(s.unknown)return "DW could not verify the assignment register.";
  return `${s.verifiedToday} verified deliverables today, ${s.running+s.queued} in progress or queued, ${s.awaitingApproval} awaiting approval, ${s.blocked+s.cancelPending} blocked or awaiting cancellation confirmation, ${s.needsReview} deliverables awaiting review; ${s.needsRevision} need revision.`;
}
/** Narrow, explicit commands only. No arbitrary model-generated tool calls. */
export function parseExecutionCommand(message:string):{kind:"status"|"portfolio"|"lesson"}|{kind:"knowledge";query:string}|{kind:"external";provider:Exclude<ExecutionProvider,"dw_local">;brief:string}|null{
  const m=message.trim().replace(/^(?:DW[, ]+)?(?:please |can you |could you |would you )/i,"").replace(/ for me[.!?]?$/i,"");
  if(/^(?:dw[,!:]?\s+)?(?:execution status|assignment status|what(?:'s| is) dw working on|what are you working on)[?.!]?$/i.test(m))return {kind:"status"};
  if(/^(?:dw[,!:]?\s+)?(?:prepare|create|build) (?:my |today's )?(?:daily |portfolio )review[.!]?$/i.test(m))return {kind:"portfolio"};
  if(/^(?:dw[,!:]?\s+)?(?:prepare|create|build) (?:my |today's )?lesson pack[.!]?$/i.test(m))return {kind:"lesson"};
  const knowledge=/^(?:dw[,!:]?\s+)?prepare (?:a |my )?knowledge brief\s*:\s*([\s\S]{1,300})$/i.exec(m);
  if(knowledge&&knowledge[1].trim())return {kind:"knowledge",query:knowledge[1].trim()};
  const external=/^(?:dw[,!:]?\s+)?delegate to (perplexity|gemini|copilot|github copilot|google workspace)\s*:\s*([\s\S]{1,8000})$/i.exec(m);
  if(external&&external[2].trim()){const provider=external[1].toLowerCase().replace("github ","").replace(" ","_") as Exclude<ExecutionProvider,"dw_local">;return {kind:"external",provider,brief:external[2].trim()};}
  return null;
}
