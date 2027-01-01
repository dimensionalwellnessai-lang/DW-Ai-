import { supportModes,supportModeLabels,supportDomains,defaultInteraction,quietActive,type Interaction,type SupportDomain,type SupportMode } from "@shared/support-modes";
import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { LearningPreferenceFields } from "@/components/learning-preference-fields";
import { supportPreferenceSchema } from "@shared/recovery";
import { Link } from "wouter";
import { useMutation,useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { apiRequest,parseApiError,queryClient } from "@/lib/queryClient";
import { supportChoices,supportLabels,supportCues,recoveryLanes,type RecoveryIssue,type RecoveryView,type SupportPreference,type RecoveryRun } from "@shared/recovery";

const root="/api/recovery";
const request=async(method:string,url:string,body?:unknown)=>(await apiRequest(method,url,body)).json();
export const refreshRecovery=()=>Promise.all([root,root+"/support","/api/knowledge","/api/execution","/api/life-os","/api/operating-cycle","/api/operating-cycle/proactive","/api/transitions"].map(key=>queryClient.invalidateQueries({queryKey:[key]})));
const field="w-full rounded-md border border-input bg-background p-2 text-sm";
const labels={attention:"Needs attention",review:"Owner review",automatic:"Eligible for existing background recovery"};
function Preferences({settings,expanded=false}:{settings:SupportPreference;expanded?:boolean}){
  const [draft,setDraft]=useState(settings);
  const [domain,setDomain]=useState<SupportDomain>("general");
  const interaction=draft.interaction??defaultInteraction;
  const update=(patch:Partial<Interaction>)=>setDraft(v=>({...v,interaction:{...(v.interaction??defaultInteraction),...patch}}));
  const toggle=(m:SupportMode,selected:SupportMode[])=>selected.includes(m)?selected.filter(x=>x!==m):[...selected,m];
  const save=useMutation({mutationFn:()=>request("PUT",root+"/support",draft),onSettled:refreshRecovery});
  return <form className="space-y-3 rounded-lg border p-3" onSubmit={e=>{e.preventDefault();save.mutate();}}>
    <h3 className="font-medium">How should DW help you switch activities?</h3>
    <label className="block text-sm">Preferred transition cue<select className={field} value={draft.cue} onChange={e=>setDraft(v=>({...v,cue:e.target.value as SupportPreference["cue"],feedback:null}))}>{supportChoices.map(c=><option key={c} value={c}>{supportLabels[c]}</option>)}</select></label>
    <p className="text-sm bg-muted/50 p-2 rounded-md">{supportCues[draft.cue]}</p>
    <label className="block text-sm">Morning briefing<select className={field} value={draft.briefing} onChange={e=>setDraft(v=>({...v,briefing:e.target.value as SupportPreference["briefing"]}))}><option value="standard">Overview of my saved day</option><option value="compact">One useful next step, with important blockers</option></select></label>
    <label className="block text-sm">How did the saved cue work for you?<select className={field} disabled={draft.cue!==settings.cue} value={draft.feedback??""} onChange={e=>setDraft(v=>({...v,feedback:(e.target.value||null) as SupportPreference["feedback"]}))}><option value="">No feedback recorded</option><option value="helpful">Helpful</option><option value="not_helpful">Not helpful</option><option value="not_tried">I haven't tried it</option></select></label>
    <p className="text-xs text-muted-foreground">DW uses your explicit choice for future HQ prompts. Feedback is yours to change and never counts as completion or a diagnosis. A new cue starts with no feedback.</p>
    <details id="support-preferences" className="rounded-lg border p-3" open={expanded||quietActive(interaction)||(typeof window!=="undefined"&&window.location.hash==="#support-preferences")}>
      <summary className="cursor-pointer font-medium">Support preferences &amp; quiet mode</summary>
      <div className="space-y-3 mt-3">
        <p className="text-xs text-muted-foreground">Choose one or several support modes. These choices change communication, never permission to execute.</p>
        <fieldset className="space-y-1"><legend className="text-sm font-medium">How I want support right now</legend>{supportModes.map(m=><label key={m} className="flex gap-2 items-center text-sm"><input type="checkbox" checked={interaction.active.includes(m)} onChange={()=>update({active:toggle(m,interaction.active)})}/>{supportModeLabels[m]}</label>)}</fieldset>
        <Button type="button" variant="ghost" size="sm" onClick={()=>update({active:[]})}>Use my defaults instead</Button>
        <label className="block text-sm">Default by life area<select className={field} value={domain} onChange={e=>setDomain(e.target.value as SupportDomain)}>{supportDomains.map(d=><option key={d}>{d}</option>)}</select></label>
        <fieldset className="space-y-1"><legend className="text-xs">Preferred support for {domain}</legend>{supportModes.filter(m=>m!=="space").map(m=><label key={m} className="flex gap-2 items-center text-sm"><input type="checkbox" checked={(interaction.defaults[domain]??[]).includes(m)} onChange={()=>update({defaults:{...interaction.defaults,[domain]:toggle(m,interaction.defaults[domain]??[])}})}/>{supportModeLabels[m]}</label>)}</fieldset>
        <label className="block text-sm">Accountability style<select className={field} value={interaction.accountability} onChange={e=>update({accountability:e.target.value as Interaction["accountability"]})}><option value="gentle">Gentle</option><option value="direct">Direct and respectful</option><option value="structured">Structured check-ins</option></select></label>
        <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={quietActive(interaction)} onChange={e=>update({quiet:{...interaction.quiet,enabled:e.target.checked,until:null},active:e.target.checked?["space"]:interaction.active.filter(m=>m!=="space")})}/>Quiet mode until I turn it off</label>
        {quietActive(interaction)&&interaction.quiet.until&&<p className="text-xs">Quiet until {new Date(interaction.quiet.until).toLocaleString()}.</p>}
        <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={interaction.quiet.keepScheduleReminders} onChange={e=>update({quiet:{...interaction.quiet,keepScheduleReminders:e.target.checked}})}/>Keep scheduled task/calendar reminders (if already enabled)</label>
        <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={interaction.quiet.keepCustomReminders} onChange={e=>update({quiet:{...interaction.quiet,keepCustomReminders:e.target.checked}})}/>Keep my custom reminders</label>
        <p className="text-xs text-muted-foreground">Quiet mode reduces DW interruptions. Authorized background work continues. It does not change commitments or external app notifications. Previously delivered device notifications are outside this control.</p>
      </div>
    </details>
    <Button size="sm" type="submit" disabled={save.isPending||JSON.stringify(draft)===JSON.stringify(settings)}>Save my preferences</Button>
    {save.isError&&<p role="alert" className="text-xs text-destructive">{parseApiError(save.error)}</p>}
    {save.isSuccess&&<p role="status" className="text-xs">Saved. Your next background review will use this choice.</p>}
  </form>;
}
/** Focused view of the same owner-scoped settings and save mutation. */
export function SupportPreferences(){
  const {user}=useAuth();
  return user?<OwnerSupportPreferences key={user.id} userId={user.id}/>:null;
}
function OwnerSupportPreferences({userId}:{userId:string}){
  const q=useQuery({queryKey:[root+"/support",userId],queryFn:async()=>supportPreferenceSchema.parse(await request("GET",root+"/support")),retry:false});
  return <section aria-label="Support preferences and quiet mode" className="space-y-3">
    {q.isPending&&<p role="status">Loading your saved preferences…</p>}
    {q.isError&&<p role="alert">Preferences unavailable. {parseApiError(q.error)} <Button variant="ghost" size="sm" onClick={()=>q.refetch()}>Retry</Button></p>}
    {q.data&&!q.isError&&<Preferences key={q.data.revision} settings={q.data} expanded/>}
    <LearningPreferenceFields allowResetOffers />
  </section>;
}
const laneLabels={calendar:"Calendar",knowledge:"Knowledge",execution:"Assignments",journey:"Life plan",notifications:"Notifications"};
function Evidence({run}:{run:RecoveryRun}){
  return <div className="text-xs space-y-2"><p>{new Date(run.startedAt).toLocaleString()} · {run.state}</p><ul className="space-y-1">{recoveryLanes.map(l=><li key={l}><span className="font-medium">{laneLabels[l]}: </span>{run.lanes[l]?run.lanes[l]!.state.replaceAll("_"," ")+" — "+run.lanes[l]!.detail:"No receipt recorded"}</li>)}</ul></div>;
}
export function RecoveryCenter({userId}:{userId:string}){
  const [filter,setFilter]=useState<"all"|RecoveryIssue["severity"]>("all");
  const q=useQuery<RecoveryView>({queryKey:[root,userId],queryFn:()=>request("GET",root),retry:false,refetchInterval:60000});
  const read=useMutation({mutationFn:(action:NonNullable<RecoveryIssue["action"]>)=>request("POST",root+"/readback",{...action,confirmRead:true}),onSettled:refreshRecovery});
  const d=q.data;
  return <section className="space-y-3" aria-label="Recovery and approval center">
    <div className="rounded-lg border p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Recovery & approvals</h2><Button variant="outline" size="sm" disabled={q.isFetching} onClick={()=>q.refetch()}>Refresh evidence</Button></div>
      <p className="text-xs text-muted-foreground">One place to resolve integration failures, existing approvals and incomplete receipts. Read-only recovery will not create tasks, dispatch external work or spend credits.</p>
      {q.isPending&&<p role="status" className="text-xs">Reading saved evidence…</p>}
      {q.isError&&<p role="alert" className="text-sm">Recovery status unavailable; do not assume everything is working. {parseApiError(q.error)}</p>}
      {d&&<>
        <div className="grid grid-cols-2 gap-2">
          <Link href="/my-plan?view=assignments" className="border rounded-md p-2 text-sm"><strong className="block text-xl">{d.approvalCount}</strong> awaiting approval</Link>
          <Link href="/my-plan?view=assignments" className="border rounded-md p-2 text-sm"><strong className="block text-xl">{d.reviewCount}</strong> receipts to review</Link>
        </div>
        <label className="block text-sm">Filter attention queue<select className={field} value={filter} onChange={e=>setFilter(e.target.value as typeof filter)}><option value="all">All shown issues ({d.totalIssues})</option><option value="attention">Needs attention</option><option value="review">Owner review</option><option value="automatic">Eligible for existing recovery</option></select></label>
        {d.issues.filter(i=>filter==="all"||i.severity===filter).length===0&&<p className="text-sm">{d.totalIssues?"No shown items in this filter.":"No actionable exceptions found in saved evidence."}</p>}
        {d.issues.filter(i=>filter==="all"||i.severity===filter).map(issue=><article key={issue.id} className="space-y-1 border-t pt-3">
          <p className="text-xs text-muted-foreground">{labels[issue.severity]}</p><h3 className="text-sm font-medium break-words">{issue.title}</h3><p className="text-xs break-words">{issue.detail}</p>
          <div className="flex gap-2 flex-wrap items-center"><Link className="text-xs underline" href={issue.href}>Open original record</Link>{issue.action&&<Button variant="outline" size="sm" disabled={read.isPending} onClick={()=>read.mutate(issue.action!)}>Verify selected {issue.action.kind==="calendar"?"calendar":"source"} (read only)</Button>}</div>
        </article>)}
        {read.isError&&<p role="alert" className="text-xs text-destructive">{parseApiError(read.error)}</p>}
        {read.data?.state&&<p role="status" className="text-xs">Readback result: {String(read.data.state).replaceAll("_"," ")}. Check the original source receipt.</p>}
        <p className="text-xs text-muted-foreground">{d.limitations}</p>
      </>}
    </div>
    {d&&<>
      <div className="rounded-lg border p-3 space-y-2">
        <h3 className="font-medium">Background recovery history</h3>
        {d.currentRun&&<Evidence run={d.currentRun}/>}
        {d.history.length?<details open={!d.currentRun}><summary className="cursor-pointer text-sm">{d.history.length} recent run receipts</summary><div className="mt-2 space-y-3">{d.history.map((run,i)=><details key={run.startedAt+":"+i} className="border-t pt-2" open={i===0}><summary className="cursor-pointer text-xs">{new Date(run.startedAt).toLocaleString()} · {run.state}</summary><Evidence run={run}/></details>)}</div></details>:<p className="text-xs text-muted-foreground">No recovery runs recorded yet. Existing HQ check-ins must be enabled and the server running.</p>}
      </div>
      <Link href="/my-plan?view=support" className="text-sm underline text-primary">Support preferences &amp; quiet mode</Link>
      <Preferences key={d.settings.revision} settings={d.settings}/>
    </>}
  </section>;
}
