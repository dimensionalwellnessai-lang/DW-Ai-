import { TogetherButton } from "@/components/together";
import { cue } from "@shared/together";
import { useState } from "react";
import { useQuery,useMutation } from "@tanstack/react-query";
import { apiRequest,parseApiError,queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card,CardContent } from "@/components/ui/card";
import { useLocation } from "wouter";
import type { LifeOsProfile, LifeOsBundle, LessonOutcome,CalendarMapping,CalendarSyncState } from "@shared/life-os";
import type { JourneyView } from "@shared/transformation";
type State={profile:LifeOsProfile|null;journey:JourneyView|null;calendar?:{stale:boolean;capturedAt:string;eventCount:number;assistantOnly:number;live?:boolean};existingCompleted:number};
type Preview={digest:string;expectedRevision:number;existingCompleted:number;needsCarry:boolean;lessons:{day:number;title:string;date:string}[];initialReported:{day:number;status:string}[];calendar?:{eventCount:number;assistantOnly:number;stale:boolean}};
const path="/api/life-os";
const update=()=>Promise.all([path,"/api/transformation","/api/transitions","/api/operating-cycle","/api/operating-cycle/proactive","/api/operating-cycle/journey","/api/feed",path+"/calendar"].map(key=>queryClient.invalidateQueries({queryKey:[key]})));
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
    <p className="text-sm text-muted-foreground">{profile?<>Linked privately: <a className="underline" href={profile.bundle.source.workbookUrl} target="_blank" rel="noreferrer">{profile.bundle.source.title}</a>. <a className="underline" href={profile.bundle.source.masterUrl} target="_blank" rel="noreferrer">Master Life OS source</a>. {journey?.completedDays??0}/90 explicitly completed. Your calendar dates do not mark lessons complete.</>:"Use your own approved 90-day workbook instead of starting another curriculum. Import a private source bundle only if you have one."}</p>
    {calendar&&<p className="text-xs text-muted-foreground">{calendar.eventCount} read-only calendar records ({calendar.assistantOnly} assistant-only). Captured {new Date(calendar.capturedAt).toLocaleString()}. {calendar.stale?"Refresh before booking new time.":calendar.live?"Last complete Google read; changes after that time are not yet known.":"Existing calendar remains authoritative."}</p>}
    {profile?.bundle.calendar&&<CalendarConnection key={userId} userId={userId} profile={profile}/>}
    {profile&&journey&&<DayRecord key={journey.lesson?.day??"finished"} profile={profile} journey={journey} navigate={navigate}/>}
    <details><summary className="text-sm cursor-pointer">{profile?"Refresh approved source snapshot":"Import existing curriculum and calendar"}</summary>
      <div className="space-y-3 mt-3"><p className="text-xs">Only your authenticated account sees this data. No Google events, reminders, publishing or completed lessons are created by importing dates. Replacing a source bundle disconnects live refresh until you approve the calendar mapping again.</p>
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
  const [editRevision,setEditRevision]=useState(profile.revision);
  const [status,setStatus]=useState<LessonOutcome["status"]>(old?.status??"partial"),[note,setNote]=useState(old?.privateNote??""),[publicText,setPublicText]=useState(old?.approvedPublicText??""),[approved,setApproved]=useState(!!old?.approvedPublicText),[err,setErr]=useState("");
  const lesson=profile.bundle.lessons[day-1];
  const changeDay=(n:number)=>{const next=profile.outcomes[n];setDay(n);setEditRevision(profile.revision);setStatus(next?.status??"partial");setNote(next?.privateNote??"");setPublicText(next?.approvedPublicText??"");setApproved(!!next?.approvedPublicText);setErr("");};
  const save=useMutation({mutationFn:async()=>apiRequest("PUT",path+"/outcome",{day,revision:editRevision,status,privateNote:note,approvedPublicText:approved?publicText:"",approvePublicText:approved}),onSuccess:async r=>{const data=await r.json();setEditRevision(data.revision);setErr("");await update();},onError:e=>setErr(parseApiError(e))});
  const content=useMutation({mutationFn:async()=>(await apiRequest("GET",path+"/content/"+day)).json(),onSuccess:()=>navigate("/talk?"+new URLSearchParams({draftDay:String(day),src:"life-os-content"})),onError:e=>setErr(parseApiError(e))});
  return <div className="border-t pt-3 space-y-2">
    <label className="text-sm">Review or record a lesson <select className="block w-full border rounded p-2 bg-background" value={day} onChange={e=>changeDay(Number(e.target.value))}>{profile.bundle.lessons.map(l=><option key={l.day} value={l.day}>Day {l.day} — {l.title} ({profile.outcomes[l.day]?.status??"not recorded"})</option>)}</select></label>
    <p className="text-xs text-muted-foreground">{lesson.date} · {old?.status??"No outcome recorded"}</p>
    <TogetherButton label="Study with DW" plan={{kind:"study",title:lesson.title,steps:[cue(lesson.materials||"Gather your materials."),cue(lesson.concept),cue(lesson.practice),cue("Explain the idea in your own words. Compare with the lesson."),cue(lesson.reflection)]}}/>
    <details><summary className="text-sm">Lesson, practice and resources</summary><div className="text-sm whitespace-pre-wrap space-y-2"><p>{lesson.concept}</p><p>{lesson.practice}</p><p>{lesson.reflection}</p>{lesson.materials&&<p>{lesson.materials}</p>}{lesson.resourceNote&&<p>{lesson.resourceNote}</p>}{lesson.resources.map(url=><a className="block underline break-all" target="_blank" rel="noreferrer" key={url} href={url}>{url}</a>)}</div></details>
    <label className="text-sm">Actual outcome <select className="block bg-background border rounded p-2" value={status} onChange={e=>setStatus(e.target.value as LessonOutcome["status"])}>{(["partial","rest","skipped","completed"] as const).map(s=><option key={s} value={s} disabled={old?.status==="completed"&&s!=="completed"}>{s}</option>)}</select></label>
    <label className="text-sm">Private reflection<textarea className="block border rounded p-2 w-full bg-background" rows={3} maxLength={4000} value={note} onChange={e=>setNote(e.target.value)}/></label>
    <label className="text-sm">Separate public material (optional)<textarea className="block border rounded p-2 w-full bg-background" rows={3} maxLength={1600} value={publicText} onChange={e=>{setPublicText(e.target.value);setApproved(false);}}/></label>
    <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)}/>I approve only this separate text for a private content draft.</label>
    <div className="flex flex-wrap gap-2"><Button size="sm" disabled={save.isPending||journey.status==="paused"} onClick={()=>save.mutate()}>Save actual outcome</Button>
      {old?.approvedPublicText&&profile.bundle.content&&<Button variant="outline" size="sm" disabled={content.isPending||!approved||publicText!==old.approvedPublicText} onClick={()=>content.mutate()}>Open approved draft prompt in DW</Button>}</div>
    {err&&<p role="alert" className="text-xs text-destructive">{err}</p>}
    {editRevision!==profile.revision&&<div className="text-xs">The saved source changed. Your unsaved text is retained. <Button size="sm" variant="outline" onClick={()=>changeDay(day)}>Reload saved lesson</Button> <Button size="sm" variant="outline" onClick={()=>setEditRevision(profile.revision)}>Keep my draft for review</Button></div>}
  </div>;
}

type Connection={available:boolean;connected:boolean;sync:CalendarSyncState|null};
type CalendarChoice={id:string;title:string;primary:boolean};
const calendarPath=path+"/calendar";
function CalendarConnection({userId,profile}:{userId:string;profile:LifeOsProfile}){
  const q=useQuery<Connection>({queryKey:[calendarPath,userId],queryFn:async()=>(await apiRequest("GET",calendarPath)).json(),retry:false});
  const [choices,setChoices]=useState<CalendarChoice[]>([]),[mapping,setMapping]=useState<CalendarMapping[]>([]),[confirmed,setConfirmed]=useState(false),[generation,setGeneration]=useState(""),[message,setMessage]=useState("");
  const connection=q.data,sync=connection?.sync;
  const action=useMutation({mutationFn:async(kind:"connect"|"list"|"save"|"refresh"|"disconnect")=>{
    setMessage("");
    if(kind==="connect"){const r=await (await apiRequest("POST",calendarPath+"/connect",{})).json();window.location.assign(r.url);return;}
    if(kind==="list"){
      const r=await (await apiRequest("GET",calendarPath+"/sources")).json() as CalendarChoice[];
      setChoices(r);setGeneration(sync?.generation??"");
      setMapping(profile.bundle.calendar!.sources.map(source=>sync?.mapping.find(m=>m.source===source)??{source,calendarId:"",ownerAction:profile.bundle.calendar!.events.some(e=>e.calendar===source&&e.ownerAction)}));
      setConfirmed(false);return;
    }
    if(kind==="disconnect"){await apiRequest("DELETE",calendarPath);setChoices([]);setMapping([]);setConfirmed(false);setMessage("Disconnected locally. The previous snapshot is not live.");return;}
    if(kind==="save"){
      await apiRequest("PUT",calendarPath+"/selection",{generation,mapping});setChoices([]);setMapping([]);setConfirmed(false);
    }
    const r=await (await apiRequest("POST",calendarPath+"/refresh",{})).json();
    setMessage(r.status==="refreshed"?"Complete selected-calendar refresh verified.":r.status==="not_due"?"A refresh is already recent or running. Check the saved timestamp.":"Refresh not verified. Review the saved status.");
  },onError:e=>setMessage(parseApiError(e)),onSettled:()=>update()});
  if(q.isError)return <p className="text-xs">Live calendar status unavailable. <Button size="sm" variant="ghost" onClick={()=>q.refetch()}>Retry</Button></p>;
  if(!connection)return null;
  const selected=mapping.length>0&&mapping.every(m=>!!m.calendarId)&&new Set(mapping.map(m=>m.calendarId)).size===mapping.length;
  return <section className="border-t pt-3 space-y-2">
    <h3 className="text-sm font-medium">Keep your calendar current</h3>
    <p className="text-xs text-muted-foreground">Google read-only access is separate from your imported source. DW reads titles, times and available owner-facing instructions from only your approved mapped calendars, never changes them, and uses the existing opt-in headquarters review for refreshes.</p>
    {!connection.available&&<p className="text-xs">Live connection is not configured on this server. The approved snapshot remains available.</p>}
    {!connection.connected&&connection.available&&<Button size="sm" variant="outline" disabled={action.isPending} onClick={()=>action.mutate("connect")}>Connect Google read-only</Button>}
    {connection.connected&&<>
      <p className="text-xs">{sync?.mapping.length??0} mapped sources. {sync?.lastSuccessAt?"Last complete read: "+new Date(sync.lastSuccessAt).toLocaleString():"No complete live read yet."}</p>
      {sync?.error&&<p role="status" className="text-xs text-destructive">{sync.error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={action.isPending||!connection.available} onClick={()=>action.mutate("list")}>Choose calendars</Button>
        <Button size="sm" variant="outline" disabled={action.isPending||!connection.available||!sync?.mapping.length} onClick={()=>action.mutate("refresh")}>Refresh now</Button>
        <Button size="sm" variant="ghost" disabled={action.isPending} onClick={()=>action.mutate("disconnect")}>Disconnect</Button>
      </div>
      {mapping.length>0&&<div className="space-y-2 border rounded p-3">
        <p className="text-xs">Match every existing source to its exact authorized calendar. Mark assistant-only calendars so their work does not fill your personal agenda. No changes will be made in Google.</p>
        {mapping.map((m,i)=><div key={m.source} className="space-y-1">
          <label className="text-xs">{m.source}<select aria-label={"Google calendar for "+m.source} className="block w-full bg-background border rounded p-2" value={m.calendarId} onChange={e=>{setMapping(list=>list.map((x,j)=>j===i?{...x,calendarId:e.target.value}:x));setConfirmed(false);}}>
            <option value="">Select an authorized calendar</option>{choices.map(c=><option key={c.id} value={c.id}>{c.title}{c.primary?" (primary)":""} — {c.id}</option>)}</select></label>
          <label className="text-xs flex items-center gap-2"><input type="checkbox" checked={m.ownerAction} onChange={e=>{setMapping(list=>list.map((x,j)=>j===i?{...x,ownerAction:e.target.checked}:x));setConfirmed(false);}}/>Personal commitments (unchecked = assistant-only)</label>
        </div>)}
        <label className="text-xs flex gap-2"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I approve these exact source mappings and read-only refreshes.</label>
        <Button size="sm" disabled={!confirmed||!selected||action.isPending} onClick={()=>action.mutate("save")}>Approve and refresh</Button>
      </div>}
    </>}
    {action.isPending&&<p className="text-xs">Checking calendar access…</p>}
    {message&&<p role="status" className="text-xs">{message}</p>}
  </section>;
}
