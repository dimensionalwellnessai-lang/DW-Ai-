import { asksForWorkout,workoutReply } from "@shared/guided-workout";
import { parseKnowledgeCommand,knowledgeSummaryText } from "@shared/knowledge";
import { parseExecutionCommand,providerNames,type AssignmentSpec,type ExecutionOperation } from "@shared/execution";
import { executionSummaryText } from "@shared/execution";
import { localDate } from "@shared/life-os";
import { createHash } from "node:crypto";
export async function handleExecutionMessage(message:string,userId?:string){
  if(asksForWorkout(message)){
    if(!userId)return {response:"Sign in to check your saved workout.",actionsTaken:[]};
    try{
      const {db}=await import("../db"),{readCycle}=await import("./operating-cycle-read"),{executionTimezone}=await import("./execution-store"),{agendaFor,dayBounds}=await import("@shared/operating-cycle");
      const response=await db.transaction(async tx=>{
        const zone=await executionTimezone(userId,tx);
        const agenda=agendaFor(await readCycle(tx,userId),...dayBounds(Date.now(),zone),zone);
        return workoutReply(agenda.items)+" Time zone: "+zone+(agenda.uncertain.length?". Some schedule information is unverified.":"");
      },{isolationLevel:"repeatable read",accessMode:"read only"});
      return {response,actionsTaken:[]};
    }catch{return {response:"Unable to read your schedule. Check Workouts on the dashboard.",actionsTaken:[]};}
  }
  const knowledge=parseKnowledgeCommand(message);
  if(knowledge){
    if(!userId)return {response:"Sign in to search your private Life OS records.",actionsTaken:[]};
    try{
      if(knowledge.kind==="status"){
        const {readKnowledgeHealth}=await import("./knowledge-health"),{readRecoveryView}=await import("./recovery-view");const [h,recovery]=await Promise.all([readKnowledgeHealth(userId),readRecoveryView(userId)]);
        return {response:knowledgeSummaryText(h.knowledge)+" "+(h.headquarters.enabled?h.headquarters.reviewStale?"Background review is stale or not verified.":"Last background review: "+h.headquarters.lastReviewAt+".":"Background review is off.")+" "+recovery.totalIssues+" shown exceptions, "+recovery.approvalCount+" awaiting approval, "+recovery.reviewCount+" receipts to review. Open System Health → Recovery & approvals. No live external search was triggered.",actionsTaken:[]};
      }
      const {searchKnowledge}=await import("./knowledge-search");const r=await searchKnowledge(userId,knowledge.query);
      return {response:(r.hits.length?r.hits.slice(0,6).map(h=>h.title+" ("+h.kind+", "+h.freshness+")\n"+h.excerpt+(h.conflict?"\nSimilar source titles differ; review before merging.":"")).join("\n\n"):"No current matching saved record.")+"\n\n"+r.limitations+(r.staleExcluded?" "+r.staleExcluded+" stale matches excluded.":"")+" Open Knowledge on your dashboard for original sources.",actionsTaken:[]};
    }catch{return {response:"I could not verify your private knowledge register. Open Knowledge to retry; I won't invent information.",actionsTaken:[]};}
  }
  const cmd=parseExecutionCommand(message);if(!cmd)return null;
  if(!userId)return {response:"Sign in to review or create private DW assignments.",actionsTaken:[]};
  try{
    const store=await import("./execution-store"),now=Date.now(),timezone=await store.executionTimezone(userId);
    if(cmd.kind==="status")return {response:executionSummaryText(await store.executionSummary(userId,now,timezone))+" Open My Plan → DW assignments for actual receipts, approvals and blockers.",actionsTaken:[]};
    let spec:AssignmentSpec;
    if(cmd.kind==="external"){
      const operations:Record<typeof cmd.provider,ExecutionOperation>={perplexity:"research",gemini:"analysis",copilot:"code_review",google_workspace:"draft"};
      spec={provider:cmd.provider,operation:operations[cmd.provider],title:"Assignment for "+providerNames[cmd.provider],brief:cmd.brief,priority:"normal",dependsOn:[]};
    }else if(cmd.kind==="knowledge")spec={provider:"dw_local",operation:"knowledge_brief",title:"Private knowledge brief",brief:"Retrieve current saved owner records for the exact query.",knowledgeQuery:cmd.query,priority:"normal",dependsOn:[]};
    else spec={provider:"dw_local",operation:cmd.kind==="portfolio"?"portfolio_review":"lesson_pack",title:cmd.kind==="portfolio"?"Daily portfolio review":"Today's lesson pack",brief:cmd.kind==="portfolio"?"Review saved commitments and projects; identify verified results, blockers and a realistic next action.":"Prepare the current saved lesson, practice and assessment.",priority:"normal",dependsOn:[]};
    const requestId="chat:"+localDate(now,timezone)+":"+createHash("sha256").update(JSON.stringify(spec)).digest("hex");
    const job=await store.createAssignment(userId,requestId,spec,now);
    return {response:"Saved “"+job.spec.title+"” in My Plan → DW assignments. Current status: "+job.status.replaceAll("_"," ")+". A proposal does not start execution; review the exact scope and approve it there. External workers require explicit consent and a verified zero-credit connection.",actionsTaken:[]};
  }catch{return {response:"I couldn't verify that assignment in the register. Open My Plan and retry; I won't claim it was saved or executed.",actionsTaken:[]};}
}
