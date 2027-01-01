/** One read-only projection over authoritative existing records and approved
 * source snapshots. No copies of tasks/goals, no inferred completions, no LLM. */
import { eq } from "drizzle-orm";
import { db } from "../db";
import { dwKnowledgeSources,dwKnowledgeLinks,dwExecutionAssignments } from "@shared/schema";
import { readCycle } from "./operating-cycle-read";
import { readLifeOs } from "./life-os-store";
import { sourceStale,type KnowledgeHit,type KnowledgeResult } from "@shared/knowledge";
import { knowledgeProviderAvailable } from "./knowledge-provider";
import type { KnowledgeTx } from "./knowledge-store";
const norm=(s:string)=>s.normalize("NFKC").toLocaleLowerCase().replace(/\s+/g," ").trim();
const words=(s:string)=>Array.from(new Set(norm(s).match(/[\p{L}\p{N}]+/gu)??[])).slice(0,20);
const text=(...parts:unknown[])=>parts.filter(x=>typeof x==="string"&&x.trim()).join("\n");
type Candidate=KnowledgeHit&{body:string;linked?:string[]};
function excerpt(body:string,query:string){
  const lower=body.toLocaleLowerCase(),w=words(query),matches=w.map(x=>lower.indexOf(x)).filter(x=>x>=0),start=matches.length?Math.max(0,Math.min(...matches)-80):0;
  return (start>0?"…":"")+body.slice(start,start+600)+(body.length>start+600?"…":"");
}
export async function searchKnowledgeIn(tx:KnowledgeTx,userId:string,query:string,now=Date.now(),includeStale=false):Promise<KnowledgeResult>{
  const q=query.trim().slice(0,300),tokens=words(q);if(!tokens.length)return {hits:[],matching:0,staleExcluded:0,limitations:"Enter a meaningful search term. No external query was sent."};
  const input=await readCycle(tx,userId,now),personal=await readLifeOs(userId,tx);
  const [records,links,assignments]=await Promise.all([tx.select().from(dwKnowledgeSources).where(eq(dwKnowledgeSources.userId,userId)),tx.select().from(dwKnowledgeLinks).where(eq(dwKnowledgeLinks.userId,userId)),tx.select({id:dwExecutionAssignments.id,spec:dwExecutionAssignments.spec,status:dwExecutionAssignments.status}).from(dwExecutionAssignments).where(eq(dwExecutionAssignments.userId,userId))]);
  const candidates:Candidate[]=[];
  const add=(kind:string,id:string,title:string,body:string,href:string,freshness:KnowledgeHit["freshness"]="saved",extra:Partial<Candidate>={})=>candidates.push({id:"app:"+kind+":"+id,kind,title,body,excerpt:"",href,freshness,...extra});
  if(input.profile?.generatedDirection)add("direction","life","My saved direction",text(input.profile.generatedDirection,input.profile.currentCapacity),"/my-life");
  for(const g of input.goals)add("goal",g.id,g.title,text(g.description,String(g.progress??"")),"/goals");
  for(const p of input.projects)add("project",p.id,p.name,text(p.description,p.status),"/plans/"+encodeURIComponent(p.id));
  const projectById=new Map(input.projects.map(p=>[p.id,p]));
  for(const m of input.milestones??[]){const parent=projectById.get(m.projectId);if(parent)add("milestone",m.id,m.title,text(parent.name,m.doneAt?"Recorded complete":"Open milestone",m.dueDate?new Date(m.dueDate).toISOString():""),"/plans/"+encodeURIComponent(parent.id));}
  for(const r of input.routines??[])add("saved_routine",r.id,r.name,text(r.isActive===false?"Inactive routine":"Saved routine",JSON.stringify(r.steps??[]).slice(0,6000)),"/routines");
  for(const p of input.lifeProjects)add("life_project",p.id,p.name,text(p.description,p.nextAction,p.status),"/my-life");
  for(const t of input.tasks)add("task",t.id,t.title,text(t.description,t.status,t.dueDate,t.scheduledStart),"/tasks");
  for(const b of input.blocks)add("routine",b.id,b.title,text(b.startTime,b.endTime,"Saved schedule block"),"/my-plan?view=routines");
  for(const h of input.habits)add("habit",h.id,h.title,text(h.frequency,"Saved habit"),"/habits");
  for(const e of input.events){
    const external=e.external,stale=external&&(!input.externalCalendar||input.externalCalendar.stale);
    add("calendar",e.id,e.title,text(e.description,e.startTime,e.endTime),"/my-plan?view=agenda",external?(stale?"stale":"verified"):"saved",external?{capturedAt:input.externalCalendar?.capturedAt}:{});
  }
  // Deliberately exclude private reflections, chat transcripts, journals and
  // unapproved personal material. They stay in their existing private screens.
  for(const l of personal?.bundle.lessons??[])add("lesson",String(l.day),l.title,text(l.concept,l.practice,l.reflection,l.materials,l.date,l.resources.join("\n")),"/my-plan?view=learning");
  for(const a of assignments)add("assignment",a.id,a.spec.title,text(a.spec.brief,a.status),"/my-plan?view=assignments&job="+encodeURIComponent(a.id));
  const byTarget=new Map(candidates.map(c=>[c.id,c]));
  for(const r of records){
    if(!r.snapshot)continue;
    const stale=sourceStale(r.status,r.lastSuccessAt?.toISOString()??null,r.selector.provider,now)||(r.selector.provider!=="manual"&&!knowledgeProviderAvailable(r.selector.provider));
    const attached=links.filter(l=>l.sourceId===r.id).map(l=>byTarget.get("app:"+l.target.kind+":"+l.target.id)?.title).filter((s):s is string=>!!s);
    candidates.push({id:"source:"+r.id,kind:r.selector.provider,title:r.title,body:text(r.snapshot.title,r.snapshot.text,...attached),excerpt:"",href:"/my-plan?view=knowledge&source="+encodeURIComponent(r.id),freshness:r.selector.provider==="manual"?"saved":stale?"stale":"verified",capturedAt:r.snapshot.capturedAt,sha256:r.snapshot.sha256,sourceId:r.id,linked:attached});
  }
  // A matching name with materially different external snapshots is a review
  // prompt, not proof of contradiction or permission to merge the records.
  const byName=new Map<string,Set<string>>();
  for(const c of candidates.filter(x=>x.sourceId&&x.sha256&&x.freshness!=="stale")){const k=norm(c.title);const a=byName.get(k)??new Set<string>();a.add(c.sha256!);byName.set(k,a);}
  const results=candidates.map(c=>{
    const title=norm(c.title),body=norm(c.body),score=tokens.reduce((n,w)=>n+(title.includes(w)?6:0)+(body.includes(w)?1:0),0)+(title.includes(norm(q))?10:0);
    return {c,score};
  }).filter(x=>x.score>0&&tokens.some(w=>norm(x.c.title).includes(w)||norm(x.c.body).includes(w)));
  const staleExcluded=results.filter(r=>r.c.freshness==="stale").length;
  const usable=results.filter(r=>includeStale||r.c.freshness!=="stale").sort((a,b)=>b.score-a.score||a.c.id.localeCompare(b.c.id));
  return {matching:usable.length,staleExcluded:includeStale?0:staleExcluded,hits:usable.slice(0,20).map(({c})=>{
    const {body,linked,...hit}=c;return {...hit,excerpt:excerpt(text(c.title,body),q),...(c.sourceId&&(byName.get(norm(c.title))?.size??0)>1?{conflict:true}:{})};
  }),limitations:"Keyword matches in saved owner-scoped records only; not a comprehensive factual or live web search. Private reflections and unapproved materials remain in their original private views. Stale snapshots are excluded unless explicitly requested."};
}
export async function searchKnowledge(userId:string,query:string,now=Date.now(),includeStale=false){
  return db.transaction(tx=>searchKnowledgeIn(tx,userId,query,now,includeStale),{isolationLevel:"repeatable read",accessMode:"read only"});
}
