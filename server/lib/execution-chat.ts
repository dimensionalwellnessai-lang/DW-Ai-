import { parseExecutionCommand,providerNames,type AssignmentSpec,type ExecutionOperation } from "@shared/execution";
import { executionSummaryText } from "@shared/execution";
import { localDate } from "@shared/life-os";
import { createHash } from "node:crypto";
export async function handleExecutionMessage(message:string,userId?:string){
  const cmd=parseExecutionCommand(message);if(!cmd)return null;
  if(!userId)return {response:"Sign in to review or create private DW assignments.",actionsTaken:[]};
  try{
    const store=await import("./execution-store"),now=Date.now(),timezone=await store.executionTimezone(userId);
    if(cmd.kind==="status")return {response:executionSummaryText(await store.executionSummary(userId,now,timezone))+" Open My Plan → DW assignments for actual receipts, approvals and blockers.",actionsTaken:[]};
    let spec:AssignmentSpec;
    if(cmd.kind==="external"){
      const operations:Record<typeof cmd.provider,ExecutionOperation>={perplexity:"research",gemini:"analysis",copilot:"code_review",google_workspace:"draft"};
      spec={provider:cmd.provider,operation:operations[cmd.provider],title:"Assignment for "+providerNames[cmd.provider],brief:cmd.brief,priority:"normal",dependsOn:[]};
    }else spec={provider:"dw_local",operation:cmd.kind==="portfolio"?"portfolio_review":"lesson_pack",title:cmd.kind==="portfolio"?"Daily portfolio review":"Today's lesson pack",brief:cmd.kind==="portfolio"?"Review saved commitments and projects; identify verified results, blockers and a realistic next action.":"Prepare the current saved lesson, practice and assessment.",priority:"normal",dependsOn:[]};
    const requestId="chat:"+localDate(now,timezone)+":"+createHash("sha256").update(JSON.stringify(spec)).digest("hex");
    const job=await store.createAssignment(userId,requestId,spec,now);
    return {response:"Saved “"+job.spec.title+"” in My Plan → DW assignments. Current status: "+job.status.replaceAll("_"," ")+". A proposal does not start execution; review the exact scope and approve it there. External workers require explicit consent and a verified zero-credit connection.",actionsTaken:[]};
  }catch{return {response:"I couldn't verify that assignment in the register. Open My Plan and retry; I won't claim it was saved or executed.",actionsTaken:[]};}
}
