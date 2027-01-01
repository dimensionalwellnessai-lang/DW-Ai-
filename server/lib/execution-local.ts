import { serverCalendarInfo } from "./life-calendar-sync";
import { searchKnowledgeIn } from "./knowledge-search";
import { knowledgeSummary } from "./knowledge-store";
import { knowledgeSummaryText } from "@shared/knowledge";
import { eq,and,desc,isNotNull } from "drizzle-orm";
import { activeSources,buildOperatingCycle,isTaskClosed,isTaskDone } from "@shared/operating-cycle";
import { contentPrompt,personalizedJourney,localDate } from "@shared/life-os";
import { journeyView,lessonForDay } from "@shared/transformation";
import { calendarEvents,tasks,transformationJourneys,dwExecutionAssignments } from "@shared/schema";
import { type ExecutionReceipt } from "@shared/execution";
import { planAction,scheduleRequestSchema,CycleError } from "./operating-cycle-action";
import { readCycle } from "./operating-cycle-read";
import { readLifeOs } from "./life-os-store";
import { executionSummary,executionTimezone,type Tx,type ExecutionRow } from "./execution-store";
import { sha256 } from "./execution-gateway";
export class LocalExecutionBlocked extends Error {}
const line=(s:unknown,max=500)=>String(s??"").replace(/[\u0000-\u001f\u007f]/g," ").slice(0,max);
export function makeReceipt(text:string,now:number,evidence:ExecutionReceipt["evidence"],references:ExecutionReceipt["references"],limitations:string,providerReceipt?:string):ExecutionReceipt{
  const bounded=text.slice(0,40000);return {format:"text/plain",text:bounded,sha256:sha256(bounded),verifiedAt:new Date(now).toISOString(),evidence,references,limitations,...(providerReceipt?{providerReceipt}:{})};
}
export async function executeLocal(tx:Tx,row:ExecutionRow,now:number):Promise<ExecutionReceipt>{
  const userId=row.userId,s=row.spec;
  const input=await readCycle(tx,userId,now),personal=await readLifeOs(userId,tx),timezone=personal?.bundle.timezone??await executionTimezone(userId,tx);
  const [guided]=await tx.select().from(transformationJourneys).where(eq(transformationJourneys.userId,userId));
  const view=guided?(personal?personalizedJourney(personal,guided.status,now):journeyView(guided.status,guided.completedDays)):null;
  const refs:ExecutionReceipt["references"]=[];
  const privateLimit="Based only on saved account records at the recorded time. No completion, external research, or real-world activity is inferred.";
  if(s.operation==="knowledge_brief"){
    const found=await searchKnowledgeIn(tx,userId,s.knowledgeQuery!,now,false);
    if(!found.hits.length)throw new LocalExecutionBlocked("No current saved knowledge matched. Review the source register; stale or disconnected information is excluded.");
    const output=["PRIVATE KNOWLEDGE BRIEF — "+line(s.knowledgeQuery,300),found.limitations,...found.hits.map(h=>[h.title+" ("+h.kind+", "+h.freshness+")",h.capturedAt?"Captured: "+h.capturedAt:"Current saved record",h.conflict?"Similar title has another distinct saved version; compare sources before deciding.":"",h.excerpt].filter(Boolean).join("\n"))].join("\n\n");
    return makeReceipt(output,now,"saved_records",found.hits.map(h=>({type:h.kind,id:h.id})),privateLimit+" Source references are historical evidence at verification time; no external worker received this text.");
  }
  if(s.operation==="portfolio_review"){
    const cycle=buildOperatingCycle(input,now,timezone),summary=await executionSummary(userId,now,timezone,tx);
    const knowledge=await knowledgeSummary(userId,now,timezone,tx);
    const feedback=await tx.select({title:dwExecutionAssignments.spec,review:dwExecutionAssignments.feedback}).from(dwExecutionAssignments).where(and(eq(dwExecutionAssignments.userId,userId),isNotNull(dwExecutionAssignments.feedback))).orderBy(desc(dwExecutionAssignments.updatedAt)).limit(5);
    const agenda=cycle.agenda.filter(a=>!a.external||!cycle.externalCalendar?.stale);
    const agendaLines=agenda.slice(0,30).map(a=>{if(a.taskId)refs.push({type:"task",id:a.taskId});return "- "+(a.allDay?"All day":new Intl.DateTimeFormat("en-US",{timeZone:timezone,hour:"numeric",minute:"2-digit"}).format(new Date(a.start)))+" — "+line(a.title)+(a.completed?" (marked done)":" (saved commitment)");});
    const sources=cycle.sources.slice(0,20).map(x=>{refs.push({type:x.kind,id:x.id});return "- "+line(x.title)+": "+x.openCount+" open, "+x.completedCount+" recorded complete; "+line(x.proposal);});
    const open=input.tasks.filter(t=>!isTaskClosed(t)),next=agenda.find(a=>Date.parse(a.start)>now&&!a.allDay&&!a.completed),date=localDate(now,timezone);
    const list=open.slice(0,20).map(t=>{refs.push({type:"task",id:t.id});return "- "+line(t.title)+(t.dueDate?" (saved due "+line(t.dueDate)+")":"");});
    const setup=cycle.externalCalendar?(cycle.externalCalendar.stale?"External calendar unverified; stale entries excluded from preparation guidance.":"External snapshot captured "+cycle.externalCalendar.capturedAt+"; later changes not inferred."):"Only the saved in-app schedule is available.";
    const text=[`DAILY PORTFOLIO REVIEW — ${date} (${timezone})`,setup,
      "YOU — saved commitments ("+agenda.length+"; showing up to 30)",...agendaLines,
      next?"Prepare for "+line(next.title)+": save your place and gather what you need before it starts.":"No next timed commitment is verified in the saved agenda.",
      "Open personal tasks ("+open.length+"; showing up to 20; not assumed missed)",...list,
      "Active sources ("+cycle.sources.length+"; showing up to 20)",...sources,
      ...(view?.lesson?["Becoming Me: Day "+view.lesson.day+" — "+line(view.lesson.title),view.completedDays+" explicitly recorded complete; "+(view.personalized?.currentOutcome??"no current outcome asserted"),"Practice: "+line(view.lesson.practice,2000)]:["No active saved guided lesson."]),
      "DW — "+summary.verifiedToday+" verified deliverables today; "+(summary.queued+summary.running)+" queued/in progress (includes this review while preparing); "+summary.awaitingApproval+" awaiting approval; "+(summary.blocked+summary.cancelPending)+" blocked/cancellation pending; "+summary.needsReview+" await review; "+summary.needsRevision+" need revision. Review feedback in DW assignments before starting replacement work.",
      ...(feedback.length?["Recent private deliverable reviews (not shared with workers):",...feedback.map(f=>"- "+line(f.title.title)+": "+f.review?.decision.replaceAll("_"," ")+(f.review?.note?" — "+line(f.review.note,1500):""))]:[]),
      "SOURCE STATUS — "+knowledgeSummaryText(knowledge)+" Review the Knowledge and System Health dashboard views for provenance and supporting records.",
      "NEXT: "+line(cycle.next?.proposal??(next?"Prepare for the next commitment.":"Choose one realistic saved responsibility or rest.")), "Nothing was marked complete, scheduled, or published by this review."].join("\n");
    return makeReceipt(text,now,"saved_records",refs,privateLimit);
  }
  if(s.operation==="source_brief"){
    const src=s.source!;
    if(src.kind==="task"){
      const t=input.tasks.find(t=>t.id===src.id);if(!t)throw new LocalExecutionBlocked("The saved task is no longer available.");
      return makeReceipt(["TASK BRIEF — "+line(t.title),"Recorded status: "+(isTaskDone(t)?"completed":isTaskClosed(t)?"cancelled":line(t.status??"open")),"Saved instructions: "+line(t.description??"No instructions recorded.",3000),
        "Saved due: "+line(t.dueDate??"none"),"Scheduled: "+line(t.scheduledStart??"none"),"Next: confirm the smallest actual outcome, record a blocker or finish the task when done. This report does not complete it."].join("\n"),now,"saved_records",[{type:"task",id:t.id}],privateLimit);
    }
    const x=activeSources(input).find(a=>a.kind===src.kind&&a.id===src.id);if(!x)throw new LocalExecutionBlocked("The saved source is no longer active or accessible.");
    return makeReceipt(["SAVED SOURCE BRIEF — "+line(x.title),"Source: "+x.kind,"Saved description: "+line(x.description??"Not recorded.",3000),
      "Recorded tasks: "+x.openCount+" open; "+x.completedCount+" completed.","Next proposed step: "+line(x.proposal),"Instructions: "+line(x.instructions,3000),
      "Check capacity and choose whether to do, delegate, or defer. No source status has been altered."].join("\n"),now,"saved_records",[{type:x.kind,id:x.id}],privateLimit);
  }
  if(s.operation==="lesson_pack"){
    const day=s.lessonDay??view?.lesson?.day;if(!day)throw new LocalExecutionBlocked("Start or resume the saved Becoming Me journey first.");
    const lesson=personal?personal.bundle.lessons[day-1]:lessonForDay(day);if(!lesson)throw new LocalExecutionBlocked("Lesson not found.");
    const privateLesson=personal?.bundle.lessons[day-1];
    const lines=["LESSON PACK — Day "+day+": "+lesson.title,lesson.concept,"Practice: "+lesson.practice,"Reflection / assessment: "+lesson.reflection,
      ...(privateLesson?.materials?["Materials: "+privateLesson.materials]:[]),...(privateLesson?.resources.length?["Saved resources:",...privateLesson.resources]:["No verified resource links saved for this lesson." ]),
      ...(privateLesson?.resourceNote?["Resource note: "+privateLesson.resourceNote]:[]),"Teach one question at a time. Record actual practice completion separately; this pack is not completion."];
    return makeReceipt(lines.join("\n"),now,"saved_records",[{type:"lesson",id:String(day)}],privateLimit);
  }
  if(s.operation==="content_brief"){
    const draft=personal&&contentPrompt(personal,s.lessonDay!);
    if(!draft)throw new LocalExecutionBlocked("No current owner-approved public material for this lesson. Private reflections are not used.");
    return makeReceipt(draft,now,"saved_records",[{type:"approved_lesson_material",id:String(s.lessonDay)}],"Editable content brief, not a finished video or published content. Uses only the current explicitly approved public material.");
  }
  if(s.operation==="schedule_action"){
    const req=scheduleRequestSchema.safeParse(s.schedule);if(!req.success)throw new LocalExecutionBlocked("The saved schedule specification is invalid.");
    const sync=personal?.calendarSync,calendar=serverCalendarInfo(personal,now);
    if(calendar?.stale||sync?.mapping.length&&(!sync.lastSuccessAt||now-Date.parse(sync.lastSuccessAt)>120000))throw new LocalExecutionBlocked("Calendar is not freshly verified. Refresh and retry; no booking was created.");
    try{
      const plan=planAction(input,userId,req.data,now);
      if(!plan.replay){await tx.insert(tasks).values({...plan.task,id:plan.taskId});await tx.insert(calendarEvents).values({...plan.event,id:plan.eventId});}
      const [task]=await tx.select().from(tasks).where(and(eq(tasks.userId,userId),eq(tasks.id,plan.taskId)));
      const [event]=await tx.select().from(calendarEvents).where(and(eq(calendarEvents.userId,userId),eq(calendarEvents.id,plan.eventId)));
      if(!task||!event||event.linkedId!==task.id||task.title!==req.data.title||event.title!==req.data.title||task.description!==req.data.instructions||event.description!==req.data.instructions||Date.parse(task.scheduledStart??"")!==Date.parse(req.data.start)||Date.parse(task.scheduledEnd??"")!==Date.parse(req.data.end)||Date.parse(event.startTime)!==Date.parse(req.data.start)||Date.parse(event.endTime)!==Date.parse(req.data.end))
        throw Error("Atomic booking readback mismatch");
      return makeReceipt(["VERIFIED DWAI BOOKING",task.title,"Start: "+event.startTime,"End: "+event.endTime,"Task: "+task.id,"Calendar event: "+event.id,"Both records were read back in the same transaction. This does not mean the scheduled activity has occurred."].join("\n"),now,"local_write_readback",[{type:"task",id:task.id},{type:"calendar_event",id:event.id}],"DWAI calendar only; no Google event, external changes or personal completion.");
    }catch(e){if(e instanceof CycleError)throw new LocalExecutionBlocked(e.message);throw e;}
  }
  throw new LocalExecutionBlocked("Unsupported local operation.");
}
