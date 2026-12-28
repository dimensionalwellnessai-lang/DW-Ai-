import { useState } from "react";
import { useQuery,useMutation } from "@tanstack/react-query";
import { apiRequest,parseApiError,queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card,CardContent } from "@/components/ui/card";
import { useLocation } from "wouter";
import type { LifeOsProfile, LifeOsBundle, LessonOutcome } from "@shared/life-os";
import type { JourneyView } from "@shared/transformation";
type State={profile:LifeOsProfile|null;journey:JourneyView|null;calendar?:{stale:boolean;capturedAt:string;eventCount:number;assistantOnly:number};existingCompleted:number};
type Preview={digest:string;expectedRevision:number;existingCompleted:number;needsCarry:boolean;lessons:{day:number;title:string;date:string}[];initialReported:{day:number;status:string}[];calendar?:{eventCount:number;assistantOnly:number;stale:boolean}};
const path="/api/life-os";
const update=()=>Promise.all([path,"/api/transformation","/api/transitions","/api/operating-cycle","/api/operating-cycle/proactive","/api/operating-cycle/journey","/api/feed"].map(key=>queryClient.invalidateQueries({queryKey:[key]})));
export function PrivateLifeOs(){
  const {user}=useAuth();
  return user?<OwnerLifeOs key={user.id} userId={user.id}/>:null;
}
function OwnerLifeOs({userId}:{userId:string}){
  const [,navigate]=useLocation();
  const q=useQuery<State>({queryKey:[path,userId],queryFn:async()=>(await apiRequest("GET",path)).json(),retry:false});
  const [bundle,setBundle]=useState<LifeOsBundle|null>(null),[preview,setPreview]=useState<Preview|null>(null),[carry,setCarry]=useState(false),[error,setError]=useState("");
  const inspect=useMutation({mutationFn:async(b:LifeOsBundle)=>(await apiRequest("POST",path+"/preview",b)).json() as Promise<Preview>,onSuccess:p=>setPreview(p),onError:e=>setError(parseApiError(e))});
  const install=useMutation({mutationFn:async()=>apiRequest("POST",path+"/import",{bundle,expectedRevision:preview!.expectedRevision,digest:preview!.digest,carryExisting:carry}),onSuccess:async()=>{setBundle(null);setPreview(null);setCarry(false);await update();},onError:e=>setError(parseApiError(e))});
  const selectFile=async(file?:File)=>{setPreview(null);setBundle(null);setError("");setCarry(false);if(!file)return;
    try{if(file.size>1750000)throw Error("Choose a JSON file under 1.75 MB.");const b=JSON.parse(await file.text());setBundle(b);inspect.mutate(b);}catch(e){setError(e instanceof Error?e.message:"Invalid source file.");}};
  if(q.isError)return <p className="text-sm">Private Life OS is temporarily unavailable. <Button variant="ghost" onClick={()=>void q.refetch()}>Retry</Button></p>;
  if(!q.data)return null;
  const {profile,journey,calendar}=q.data;
  return <Card><CardContent className="space-y-3 p-4">
    <h2 className="font-semibold">Your existing Life OS</h2>
    <p className="text-sm text-muted-foreground">{profile?<>Linked privately: <a className="underline" href={profile.bundle.source.workbookUrl} target="_blank" rel="noreferrer">{profile.bundle.source.title}</a>. {journey?.completedDays??0}/90 explicitly completed. Your calendar dates do not mark lessons complete.</>:"Use your own approved 90-day workbook instead of starting another curriculum. Import a private source bundle only if you have one."}</p>
    {calendar&&<p className="text-xs text-muted-foreground">{calendar.eventCount} read-only calendar records ({calendar.assistantOnly} assistant-only). Captured {new Date(calendar.capturedAt).toLocaleString()}. {calendar.stale?"Refresh before booking new time.":"Existing calendar remains authoritative."}</p>}
    {profile&&journey&&<DayRecord key={profile.revision+":"+journey.lesson?.day} profile={profile} journey={journey} navigate={navigate}/>}
    <details><summary className="text-sm cursor-pointer">{profile?"Refresh approved source snapshot":"Import existing curriculum and calendar"}</summary>
      <div className="space-y-3 mt-3"><p className="text-xs">Only your authenticated account sees this data. No Google events, reminders, publishing or completed lessons are created by importing dates.</p>
      <input aria-label="Private Life OS JSON" type="file" accept=".json,application/json" onChange={e=>void selectFile(e.target.files?.[0])} disabled={inspect.isPending||install.isPending}/>
      {inspect.isPending&&<p className="text-xs">Validating…</p>}
      {preview&&<div className="space-y-2"><p className="text-sm">{preview.lessons.length} lessons; {preview.initialReported.length} explicitly reported non-complete outcomes; {preview.calendar?.eventCount??0} read-only schedule records.</p>
        <details><summary className="text-xs cursor-pointer">Review all lesson titles and dates</summary><ol className="max-h-48 overflow-y-auto text-xs list-decimal pl-5">{preview.lessons.map(l=><li key={l.day}>{l.date} — {l.title}</li>)}</ol></details>
        {preview.needsCarry&&<label className="text-sm flex gap-2"><input type="checkbox" checked={carry} onChange={e=>setCarry(e.target.checked)}/>I confirm the existing {preview.existingCompleted} completed lessons map to the first lessons in this source.</label>}
        <Button size="sm" onClick={()=>install.mutate()} disabled={install.isPending||preview.needsCarry&&!carry}>{install.isPending?"Importing…":"Approve private import"}</Button>
      </div>}
      {error&&<p role="alert" className="text-xs text-destructive">{error}</p>}</div>
    </details>
  </CardContent></Card>;
}
function DayRecord({profile,journey,navigate}:{profile:LifeOsProfile;journey:JourneyView;navigate:(url:string)=>void}){
  const [day,setDay]=useState(journey.lesson?.day??90);
  const old=profile.outcomes[day];
  const [status,setStatus]=useState<LessonOutcome["status"]>(old?.status??"partial"),[note,setNote]=useState(old?.privateNote??""),[publicText,setPublicText]=useState(old?.approvedPublicText??""),[approved,setApproved]=useState(!!old?.approvedPublicText),[err,setErr]=useState("");
  const lesson=profile.bundle.lessons[day-1];
  const changeDay=(n:number)=>{const next=profile.outcomes[n];setDay(n);setStatus(next?.status??"partial");setNote(next?.privateNote??"");setPublicText(next?.approvedPublicText??"");setApproved(!!next?.approvedPublicText);setErr("");};
  const save=useMutation({mutationFn:async()=>apiRequest("PUT",path+"/outcome",{day,revision:profile.revision,status,privateNote:note,approvedPublicText:approved?publicText:"",approvePublicText:approved}),onSuccess:()=>update(),onError:e=>setErr(parseApiError(e))});
  const content=useMutation({mutationFn:async()=>(await apiRequest("GET",path+"/content/"+day)).json(),onSuccess:()=>navigate("/talk?"+new URLSearchParams({draftDay:String(day),src:"life-os-content"})),onError:e=>setErr(parseApiError(e))});
  return <div className="border-t pt-3 space-y-2">
    <label className="text-sm">Review or record a lesson <select className="block w-full border rounded p-2 bg-background" value={day} onChange={e=>changeDay(Number(e.target.value))}>{profile.bundle.lessons.map(l=><option key={l.day} value={l.day}>Day {l.day} — {l.title} ({profile.outcomes[l.day]?.status??"not recorded"})</option>)}</select></label>
    <p className="text-xs text-muted-foreground">{lesson.date} · {old?.status??"No outcome recorded"}</p>
    <details><summary className="text-sm">Lesson, practice and resources</summary><div className="text-sm whitespace-pre-wrap space-y-2"><p>{lesson.concept}</p><p>{lesson.practice}</p><p>{lesson.reflection}</p>{lesson.materials&&<p>{lesson.materials}</p>}{lesson.resourceNote&&<p>{lesson.resourceNote}</p>}{lesson.resources.map(url=><a className="block underline break-all" target="_blank" rel="noreferrer" key={url} href={url}>{url}</a>)}</div></details>
    <label className="text-sm">Actual outcome <select className="block bg-background border rounded p-2" value={status} onChange={e=>setStatus(e.target.value as LessonOutcome["status"])}>{(["partial","rest","skipped","completed"] as const).map(s=><option key={s} value={s} disabled={old?.status==="completed"&&s!=="completed"}>{s}</option>)}</select></label>
    <label className="text-sm">Private reflection<textarea className="block border rounded p-2 w-full bg-background" rows={3} maxLength={4000} value={note} onChange={e=>setNote(e.target.value)}/></label>
    <label className="text-sm">Separate public material (optional)<textarea className="block border rounded p-2 w-full bg-background" rows={3} maxLength={1600} value={publicText} onChange={e=>{setPublicText(e.target.value);setApproved(false);}}/></label>
    <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)}/>I approve only this separate text for a private content draft.</label>
    <div className="flex flex-wrap gap-2"><Button size="sm" disabled={save.isPending||journey.status==="paused"} onClick={()=>save.mutate()}>Save actual outcome</Button>
      {old?.approvedPublicText&&profile.bundle.content&&<Button variant="outline" size="sm" disabled={content.isPending||!approved||publicText!==old.approvedPublicText} onClick={()=>content.mutate()}>Open approved draft prompt in DW</Button>}</div>
    {err&&<p role="alert" className="text-xs text-destructive">{err}</p>}
  </div>;
}
