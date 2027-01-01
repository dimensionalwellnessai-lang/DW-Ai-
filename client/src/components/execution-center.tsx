import { useState } from "react";
import { useMutation,useQuery } from "@tanstack/react-query";
import { Link,useSearch } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest,parseApiError,queryClient } from "@/lib/queryClient";
import { assignmentSpecSchema,executionProviders,providerNames,operationNames,registry,executionSummaryText,type AssignmentSpec,type ExecutionItem,type ExecutionPreferences,type ExecutionSummary,type ExecutionAudit,type ExecutionProvider,type ExecutionOperation } from "@shared/execution";
type Register={items:ExecutionItem[];total:number;preferences:ExecutionPreferences;summary:ExecutionSummary;backgroundReviewEnabled:boolean;gatewayProviders:ExecutionProvider[]};
type Source={kind:"task"|"goal"|"project"|"life_project"|"insight";id:string;title:string};
const path="/api/execution";
const refresh=()=>Promise.all(["/api/recovery",path,"/api/operating-cycle","/api/operating-cycle/proactive","/api/tasks","/api/calendar","/api/today"].map(key=>queryClient.invalidateQueries({queryKey:[key]})));
const request=async(method:string,url:string,body?:unknown)=>(await apiRequest(method,url,body)).json();
const inputClass="w-full rounded-md border border-input bg-background p-2 text-sm";
function Job({job,userId,initialOpen=false}:{job:ExecutionItem;userId:string;initialOpen?:boolean}){
  const [share,setShare]=useState(false),[note,setNote]=useState(""),[open,setOpen]=useState(initialOpen);
  const detail=useQuery<{item:ExecutionItem;history:ExecutionAudit[]}>({queryKey:[path,userId,job.id],queryFn:()=>request("GET",path+"/jobs/"+job.id),enabled:open});
  const current=detail.data?.item&&detail.data.item.revision>job.revision?detail.data.item:job;
  const act=useMutation({mutationFn:(body:Record<string,unknown>)=>body.action==="run"?request("POST",path+"/jobs/"+job.id+"/run"):request("POST",path+"/jobs/"+job.id+"/command",{...body,revision:current.revision}),onSettled:refresh});
  const busy=act.isPending;
  const btn=(label:string,body:Record<string,unknown>,disabled=false)=><Button size="sm" variant="outline" disabled={busy||disabled} onClick={()=>act.mutate(body)}>{label}</Button>;
  return <article className="rounded-lg border p-3 space-y-2">
    <button type="button" className="w-full text-left flex justify-between gap-2" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>
      <span className="font-medium text-sm break-words">{current.spec.title}</span><span className="text-xs text-muted-foreground shrink-0">{current.status.replaceAll("_"," ")}</span>
    </button>
    <p className="text-xs text-muted-foreground">{providerNames[current.spec.provider]} · {operationNames[current.spec.operation]} · {current.spec.priority} priority</p>
    {current.problem&&<p className="text-xs" role="status">{current.problem}</p>}
    {open&&<>
      <p className="text-xs font-medium">Approved scope / proposal</p><p className="text-sm whitespace-pre-wrap break-words">{current.spec.brief}</p>
      {current.spec.knowledgeQuery&&<p className="text-xs">Private knowledge query: {current.spec.knowledgeQuery}</p>}
      {current.spec.source&&<p className="text-xs">Source: {current.spec.source.kind} {current.spec.source.id}</p>}
      {current.spec.lessonDay&&<p className="text-xs">Lesson {current.spec.lessonDay}</p>}
      {current.spec.schedule&&<p className="text-xs whitespace-pre-wrap">{current.spec.schedule.title} · {new Date(current.spec.schedule.start).toLocaleString([], {timeZone:current.spec.schedule.timezone})} – {new Date(current.spec.schedule.end).toLocaleTimeString([], {timeZone:current.spec.schedule.timezone})} ({current.spec.schedule.timezone}){"\n"}{current.spec.schedule.instructions}</p>}
      {current.spec.dueAt&&<p className="text-xs">Target due {new Date(current.spec.dueAt).toLocaleString()}</p>}
      {current.spec.dependsOn.length>0&&<p className="text-xs break-all">Waits for: {current.spec.dependsOn.join(", ")} (ordering only; no private data shared)</p>}
      {current.status==="awaiting_approval"&&<div className="space-y-2">
        {current.spec.provider!=="dw_local"&&<label className="flex gap-2 text-xs"><input type="checkbox" checked={share} onChange={e=>setShare(e.target.checked)}/>I explicitly approve sending this title and brief to this worker. No account records or attachments are included. Connection must be verified before dispatch.</label>}
        <div className="flex flex-wrap gap-2">{btn("Approve exact scope",{action:"approve",digest:current.digest,shareExternal:share},current.spec.provider!=="dw_local"&&!share)}{btn("Decline",{action:"decline"})}</div>
      </div>}
      <div className="flex flex-wrap gap-2">
        {["queued","waiting_external","running","cancel_requested"].includes(current.status)&&btn("Run / check now",{action:"run"})}
        {["queued","running","waiting_external","blocked","failed","cancel_requested"].includes(current.status)&&btn("Cancel",{action:"cancel"})}
        {["blocked","failed"].includes(current.status)&&btn("Retry / reconcile",{action:"retry"})}
      </div>
      {current.nextAttemptAt&&<p className="text-xs text-muted-foreground">Next eligible check: {new Date(current.nextAttemptAt).toLocaleString()}</p>}
      {current.receipt&&<div className="space-y-2 rounded-md bg-muted/40 p-3">
        <p className="font-medium text-sm">Verified deliverable</p><p className="text-xs">{new Date(current.receipt.verifiedAt).toLocaleString()} · {current.receipt.evidence.replaceAll("_"," ")}</p>
        <pre className="text-sm whitespace-pre-wrap break-words font-sans max-h-96 overflow-auto">{current.receipt.text}</pre>
        <p className="text-xs text-muted-foreground">{current.receipt.limitations}</p>
        {current.feedback&&<p className="text-xs whitespace-pre-wrap">Your review: {current.feedback.decision.replaceAll("_"," ")} · {current.feedback.note}</p>}
        <label className="block text-xs">Review feedback<textarea className={inputClass} value={note} maxLength={4000} onChange={e=>setNote(e.target.value)} rows={2}/></label>
        <div className="flex flex-wrap gap-2">{btn("Accept deliverable",{action:"feedback",decision:"accepted",note})}{btn("Needs revision",{action:"feedback",decision:"needs_revision",note},!note.trim())}</div>
      </div>}
      {act.isError&&<p role="alert" className="text-xs text-destructive">{parseApiError(act.error)}</p>}
      {act.data?.claimed===0&&<p role="status" className="text-xs">Not eligible to run yet. Check approval, pause, dependencies and next check time.</p>}
      <details><summary className="text-xs cursor-pointer">Audit history</summary>{detail.isError?<p className="text-xs">History unavailable.</p>:<ul className="text-xs space-y-1 mt-2">{detail.data?.history.map((h,i)=><li key={i}>{new Date(h.at).toLocaleString()} · {h.type.replaceAll("_"," ")} {h.detail??""}</li>)}</ul>}</details>
    </>}
  </article>;
}
function RegisterView({userId}:{userId:string}){
  const selected=new URLSearchParams(useSearch()).get("job");
  const selectedJob=useQuery<{item:ExecutionItem;history:ExecutionAudit[]}>({queryKey:[path,userId,selected],queryFn:()=>request("GET",path+"/jobs/"+selected),enabled:!!selected,retry:false});
  const [offset,setOffset]=useState(0),[provider,setProvider]=useState<ExecutionProvider>("dw_local"),[operation,setOperation]=useState<ExecutionOperation>("portfolio_review"),[title,setTitle]=useState(""),[brief,setBrief]=useState(""),[source,setSource]=useState(""),[day,setDay]=useState(""),[priority,setPriority]=useState<AssignmentSpec["priority"]>("normal"),[due,setDue]=useState(""),[dependency,setDependency]=useState(""),[requestId,setRequestId]=useState(()=>crypto.randomUUID()),[error,setError]=useState("");
  const q=useQuery<Register>({queryKey:[path,userId,offset],queryFn:()=>request("GET",path+"?offset="+offset),refetchInterval:30000,retry:false});
  const sources=useQuery<Source[]>({queryKey:[path,userId,"sources"],queryFn:()=>request("GET",path+"/sources"),enabled:operation==="source_brief"});
  const create=useMutation({mutationFn:(spec:AssignmentSpec)=>request("POST",path+"/jobs",{requestId,spec}),onSuccess:async()=>{setTitle("");setBrief("");setRequestId(crypto.randomUUID());setOffset(0);await refresh();}});
  const save=useMutation({mutationFn:(p:ExecutionPreferences)=>request("PUT",path+"/preferences",p),onSettled:refresh});
  const edit=()=>{setRequestId(crypto.randomUUID());setError("");};
  const data=q.data,p=data?.preferences;
  return <section id="dw-assignments" aria-label="DW assignments" className="rounded-xl border bg-card p-4 space-y-4">
    <div><h2 className="font-semibold">DW assignments</h2><p className="text-xs text-muted-foreground">A single private register for DW’s own work, approvals, receipts and blockers. Your personal tasks stay separate.</p></div>
    {q.isPending&&<p className="text-sm">Loading assignments…</p>}{q.isError&&<p role="alert">Could not verify assignments. <Button size="sm" onClick={()=>void q.refetch()}>Retry</Button></p>}
    {selected&&<div className="space-y-2"><Link href="/my-plan?view=assignments" className="text-xs underline">Back to all assignments</Link>{selectedJob.isError?<p role="alert" className="text-sm">Selected assignment unavailable.</p>:selectedJob.data?<Job key={selectedJob.data.item.id} job={selectedJob.data.item} userId={userId} initialOpen/>:<p role="status" className="text-xs">Loading selected assignment…</p>}</div>}
    {data&&p&&<>
      <p className="text-sm">{executionSummaryText(data.summary)}</p>
      <div className="rounded-md bg-muted/40 p-3 space-y-2 text-sm">
        <label className="flex gap-2"><input type="checkbox" checked={p.paused} disabled={save.isPending} onChange={e=>save.mutate({...p,paused:e.target.checked})}/>Pause new work and checks</label>
        <label className="flex gap-2"><input type="checkbox" checked={p.backgroundEnabled} disabled={save.isPending} onChange={e=>save.mutate({...p,backgroundEnabled:e.target.checked})}/>Run approved assignments in background</label>
        <label className="flex gap-2"><input type="checkbox" checked={p.dailyReview} disabled={save.isPending||!p.backgroundEnabled} onChange={e=>save.mutate({...p,dailyReview:e.target.checked})}/>Standing consent: one private portfolio review each day</label>
        {!data.backgroundReviewEnabled&&<p className="text-xs">Background execution also requires existing <Link href="/command-center" className="underline">headquarters check-ins</Link> to be enabled.</p>}
        <p className="text-xs text-muted-foreground">Pausing cannot confirm that a previously dispatched external worker has stopped; request cancellation and check its receipt. Local work uses saved data and no model credits. External workers are fail-closed until owner authorization and a zero-credit gateway are verified. No publishing or deployment.</p>
        {save.isError&&<p role="alert" className="text-xs text-destructive">{parseApiError(save.error)}</p>}
      </div>
      <details><summary className="cursor-pointer font-medium text-sm">Create an assignment</summary>
        <form className="space-y-2 mt-3" onChange={edit} onSubmit={e=>{
          e.preventDefault();
          if(create.isPending)return;
          const selected=sources.data?.find(x=>x.kind+":"+x.id===source);
          const parsed=assignmentSpecSchema.safeParse({provider,operation,title,brief,priority,...(operation==="knowledge_brief"?{knowledgeQuery:brief}:{}),dependsOn:dependency?[dependency]:[],...(operation==="source_brief"&&selected?{source:{kind:selected.kind,id:selected.id}}:{}),...(["lesson_pack","content_brief"].includes(operation)&&day?{lessonDay:Number(day)}:{}),...(due?{dueAt:new Date(due).toISOString()}: {})});
          if(!parsed.success){setError(parsed.error.issues[0]?.message??"Check the assignment details.");return;}
          create.mutate(parsed.data);
        }}>
          <label className="block text-xs">Worker<select className={inputClass} value={provider} onChange={e=>{const v=e.target.value as ExecutionProvider;setProvider(v);setOperation(registry[v][0]);setSource("");setDay("");}}>{executionProviders.map(v=><option key={v} value={v}>{providerNames[v]}{v!=="dw_local"&&!data.gatewayProviders.includes(v)?" (not configured)":""}</option>)}</select></label>
          <label className="block text-xs">Work type<select className={inputClass} value={operation} onChange={e=>setOperation(e.target.value as ExecutionOperation)}>{registry[provider].filter(v=>v!=="schedule_action").map(v=><option key={v} value={v}>{operationNames[v]}</option>)}</select></label>
          <label className="block text-xs">Title<Input required maxLength={200} value={title} onChange={e=>setTitle(e.target.value)}/></label>
          <label className="block text-xs">{operation==="knowledge_brief"?"Exact knowledge search query (up to 300 characters)":"Exact brief"}<textarea required className={inputClass} rows={4} maxLength={operation==="knowledge_brief"?300:8000} value={brief} onChange={e=>setBrief(e.target.value)}/></label>
          {operation==="source_brief"&&<label className="block text-xs">Saved source<select required className={inputClass} value={source} onChange={e=>setSource(e.target.value)}><option value="">Select a source</option>{sources.data?.map(v=><option key={v.kind+":"+v.id} value={v.kind+":"+v.id}>{v.title} ({v.kind})</option>)}</select></label>}
          {["lesson_pack","content_brief"].includes(operation)&&<label className="block text-xs">Lesson day {operation==="lesson_pack"?"(blank = current)":""}<Input type="number" min={1} max={90} required={operation==="content_brief"} value={day} onChange={e=>setDay(e.target.value)}/></label>}
          <label className="block text-xs">Priority<select className={inputClass} value={priority} onChange={e=>setPriority(e.target.value as AssignmentSpec["priority"])}><option>normal</option><option>high</option><option>low</option></select></label>
          <label className="block text-xs">Target date (optional)<Input type="datetime-local" value={due} onChange={e=>setDue(e.target.value)}/></label>
          <label className="block text-xs">Wait for another assignment (optional)<select className={inputClass} value={dependency} onChange={e=>setDependency(e.target.value)}><option value="">None</option>{data.items.map(v=><option key={v.id} value={v.id}>{v.spec.title}</option>)}</select></label>
          <Button disabled={create.isPending} type="submit" size="sm">Save proposal for approval</Button>
          {(error||create.isError)&&<p role="alert" className="text-xs text-destructive">{error||parseApiError(create.error)}</p>}
        </form>
      </details>
      {!data.items.length?<p className="text-sm text-muted-foreground">No saved assignments yet. Start with a daily review or a lesson pack.</p>:data.items.filter(job=>job.id!==selected).map(job=><Job key={job.id} job={job} userId={userId}/>)}
      {data.total>20&&<div className="flex gap-2 items-center"><Button size="sm" variant="outline" disabled={offset===0} onClick={()=>setOffset(x=>Math.max(0,x-20))}>Previous</Button><span className="text-xs">{offset+1}–{Math.min(offset+20,data.total)} of {data.total}</span><Button size="sm" variant="outline" disabled={offset+20>=data.total} onClick={()=>setOffset(x=>x+20)}>Next</Button></div>}
    </>}
  </section>;
}
export function ExecutionCenter(){const {user}=useAuth();return user?.id?<RegisterView key={user.id} userId={user.id}/>:null;}
