import { useState } from "react";
import { useQuery,useMutation } from "@tanstack/react-query";
import { Link,useSearch,useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest,parseApiError,queryClient } from "@/lib/queryClient";
import { knowledgeProviders,sourceProviderNames,knowledgeSourceSchema,type KnowledgeProvider,type ConnectedProvider,type KnowledgeSource,type KnowledgeResult,type KnowledgeLink,type Snapshot,type LinkTarget } from "@shared/knowledge";
const root="/api/knowledge";
const field="w-full rounded-md border border-input bg-background p-2 text-sm";
type Connection={provider:ConnectedProvider;configured:boolean;credentialStored:boolean;credentialUpdatedAt:string|null;limitation:string};
type Register={sources:KnowledgeSource[];connections:Connection[];headquartersEnabled:boolean};
type Detail={source:KnowledgeSource;text:string|null;versions:(Snapshot&{id:string})[];links:KnowledgeLink[]};
type Target=LinkTarget&{title:string};
const req=async(method:string,path:string,body?:unknown)=>(await apiRequest(method,path,body)).json();
const refresh=()=>Promise.all([root,"/api/recovery","/api/operating-cycle/proactive","/api/execution"].map(key=>queryClient.invalidateQueries({queryKey:[key]})));
function Connect({connections,userId}:{connections:Connection[];userId:string}){
  const [token,setToken]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
  const [consent,setConsent]=useState(false);
  async function run(provider:ConnectedProvider,mode:"connect"|"disconnect"){
    setBusy(true);setMessage("");
    try{
      if(mode==="disconnect"){await req("DELETE",root+"/connect/"+provider);setMessage("Disconnected locally. In-flight reads may finish but are discarded. Revoke access with the provider to invalidate its token. Remove individual sources to purge saved history.");}
      else if(provider==="github"){
        const value=token;setToken("");await req("POST",root+"/connect/github/token",{token:value,consent:true});setMessage("Credential saved securely. Select a record and verify readback before treating it as current.");
      }else{
        const result=await req("POST",root+"/connect/"+provider+"/google",{consent:true});window.location.assign(result.url);return;
      }
      await refresh();
    }catch(e){setToken("");setMessage(parseApiError(e));}
    finally{setBusy(false);}
  }
  return <section className="border rounded-lg p-3 space-y-3">
    <h3 className="font-medium text-sm">Read-only connections</h3>
    <p className="text-xs text-muted-foreground">Register the exact files, threads, or GitHub records you authorize. A stored credential is not a verified connection. No app writes, AI credits, or broad automatic scans.</p>
    <label className="flex gap-2 text-xs"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>I approve the requested read-only connection. Only selected records may be read.</label>
    {connections.map(c=><div className="border-t pt-2 space-y-2" key={c.provider}>
      <p className="text-sm font-medium">{sourceProviderNames[c.provider]}</p>
      <p className="text-xs">{!c.configured?"Not configured on this server.":c.credentialStored?"Credential saved; verify selected-record access.":"Not connected."}</p>
      {c.provider==="github"&&c.configured&&<label className="block text-xs">Fine-grained read-only GitHub token<Input type="password" autoComplete="off" value={token} onChange={e=>setToken(e.target.value)} placeholder="Enter privately; never paste in chat" maxLength={8192}/></label>}
      <div className="flex gap-2 flex-wrap"><Button size="sm" variant="outline" disabled={busy||!consent||!c.configured||c.provider==="github"&&token.length<12} onClick={()=>void run(c.provider,"connect")}>{c.credentialStored?"Reconnect":"Connect"}</Button>{c.credentialStored&&<Button size="sm" variant="ghost" disabled={busy} onClick={()=>void run(c.provider,"disconnect")}>Disconnect locally</Button>}</div>
    </div>)}
    {message&&<p role="status" className="text-xs">{message}</p>}
    <p className="text-xs text-muted-foreground">Calendar is managed through your existing Life OS. Finance, content platforms, iCloud and other services can use approved manual snapshots until a dedicated connection is verified.</p><Link href="/my-plan?view=learning" className="text-xs underline">Manage existing calendar and Life OS source</Link>
  </section>;
}
function SourceDetail({id,userId,onDelete}:{id:string;userId:string;onDelete:()=>void}){
  const [confirmDelete,setConfirmDelete]=useState(false),[target,setTarget]=useState(""),[label,setLabel]=useState(""),[edit,setEdit]=useState(false),[title,setTitle]=useState(""),[content,setContent]=useState(""),[background,setBackground]=useState(false),[revision,setRevision]=useState(0);
  const q=useQuery<Detail>({queryKey:[root,userId,id],queryFn:()=>req("GET",root+"/sources/"+id),retry:false,refetchInterval:30000});
  const targets=useQuery<Target[]>({queryKey:[root,userId,"targets"],queryFn:()=>req("GET",root+"/targets"),enabled:!!q.data,retry:false});
  const action=useMutation({mutationFn:async(x:{kind:string;body?:unknown;link?:string})=>{
    const p=root+"/sources/"+id;
    if(x.kind==="sync")return req("POST",p+"/sync",{confirmRead:true});
    if(x.kind==="edit")return req("PUT",p,x.body);
    if(x.kind==="delete")return req("DELETE",p,x.body);
    if(x.kind==="link")return req("POST",p+"/links",x.body);
    return req("DELETE",p+"/links/"+x.link);
  },onSuccess:async(_,x)=>{if(x.kind==="delete")onDelete();if(x.kind==="edit")setEdit(false);if(x.kind==="link"){setTarget("");setLabel("");}await refresh();}});
  if(q.isError)return <p role="alert" className="text-xs">Could not read source. <Button size="sm" onClick={()=>q.refetch()}>Retry</Button></p>;
  const d=q.data,s=d?.source;if(!s||!d)return <p className="text-xs">Loading selected source…</p>;
  return <article className="rounded-lg border p-3 space-y-3">
    <div><h3 className="font-medium break-words">{s.title}</h3><p className="text-xs text-muted-foreground">{sourceProviderNames[s.selector.provider]} · {s.stale?"Stale / unverified":s.status} · revision {s.revision}</p></div>
    {s.problem&&<p className="text-xs" role="status">{s.problem}</p>}
    {s.snapshot&&<div className="space-y-2">
      <p className="text-xs">Last captured: {new Date(s.snapshot.capturedAt).toLocaleString()}. {s.snapshot.limitations}</p>
      {s.snapshot.url&&<a className="text-xs underline" href={s.snapshot.url} target="_blank" rel="noreferrer">Open selected original source</a>}
      {s.stale&&<p className="text-xs font-medium">Historical copy — not current. Excluded from ordinary DW retrieval.</p>}
      <pre className="whitespace-pre-wrap break-words font-sans text-sm max-h-80 overflow-auto bg-muted/40 p-2 rounded">{d.text}</pre>
    </div>}
    <div className="flex flex-wrap gap-2">
      {s.selector.provider!=="manual"&&<Button variant="outline" size="sm" disabled={action.isPending} onClick={()=>action.mutate({kind:"sync"})}>Verify / refresh selected record</Button>}
      <Button variant="outline" size="sm" disabled={action.isPending} onClick={()=>{setEdit(true);setTitle(s.title);setContent(d.text??"");setBackground(s.background);setRevision(s.revision);}}>Edit source settings</Button>
    </div>
    {action.data?.state&&<p role="status" className="text-xs">Refresh result: {String(action.data.state).replaceAll("_"," ")}. Check the saved receipt above.</p>}
    {edit&&<form className="space-y-2 border rounded p-2" onSubmit={e=>{e.preventDefault();action.mutate({kind:"edit",body:{title,background,revision,...(s.selector.provider==="manual"?{content}: {})}});}}>
      <label className="block text-xs">Label<Input required value={title} maxLength={200} onChange={e=>setTitle(e.target.value)}/></label>
      {s.selector.provider==="manual"?<label className="block text-xs">Private snapshot<textarea className={field} value={content} onChange={e=>setContent(e.target.value)} rows={5} maxLength={40000} required/></label>:<label className="flex gap-2 text-xs"><input type="checkbox" checked={background} onChange={e=>setBackground(e.target.checked)}/>Authorize periodic read-only refresh using existing HQ background check-ins.</label>}
      <Button type="submit" size="sm" disabled={action.isPending}>Save exact revision</Button><Button type="button" variant="ghost" size="sm" onClick={()=>setEdit(false)}>Cancel</Button>
    </form>}
    <details><summary className="cursor-pointer text-sm font-medium">Source versions ({d.versions.length})</summary><p className="text-xs text-muted-foreground">Last ten changed snapshots; identical reads do not create a new version.</p>{d.versions.map(v=><details key={v.id} className="border-t mt-2"><summary className="text-xs cursor-pointer">{new Date(v.capturedAt).toLocaleString()} · {v.sha256.slice(0,12)}</summary><pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words text-xs font-sans">{v.text}</pre></details>)}</details>
    <div className="space-y-2"><h4 className="text-sm font-medium">Relationships</h4><p className="text-xs text-muted-foreground">Link to existing goals, projects, tasks or lessons. Linking does not change their content or completion.</p>
      {d.links.map(l=><div key={l.id} className="text-xs flex justify-between gap-2 items-center"><span>{l.label} · {targets.data?.find(t=>t.kind===l.target.kind&&t.id===l.target.id)?.title??"Original target unavailable"}</span><Button variant="ghost" size="sm" onClick={()=>action.mutate({kind:"unlink",link:l.id})} disabled={action.isPending}>Remove link</Button></div>)}
      <label className="block text-xs">Existing saved record<select className={field} value={target} onChange={e=>setTarget(e.target.value)}><option value="">Select…</option>{targets.data?.map(t=><option key={t.kind+":"+t.id} value={t.kind+":"+t.id}>{t.title} ({t.kind})</option>)}</select></label>
      <label className="block text-xs">Relationship label<Input value={label} onChange={e=>setLabel(e.target.value)} maxLength={300} placeholder="Supports, evidence for, reference…"/></label>
      <Button size="sm" variant="outline" disabled={action.isPending||!target||!label.trim()} onClick={()=>{const t=targets.data?.find(t=>t.kind+":"+t.id===target);if(t)action.mutate({kind:"link",body:{target:{kind:t.kind,id:t.id},label}});}}>Add relationship</Button>
    </div>
    <label className="flex gap-2 text-xs"><input type="checkbox" checked={confirmDelete} onChange={e=>setConfirmDelete(e.target.checked)}/>Remove this source and its saved versions and relationships from Knowledge. The original external record is unchanged; any prior private DW deliverables remain in the assignment register.</label>
    <Button variant="destructive" size="sm" disabled={!confirmDelete||action.isPending} onClick={()=>action.mutate({kind:"delete",body:{revision:s.revision}})}>Remove selected source</Button>
    {action.isError&&<p role="alert" className="text-xs text-destructive">{parseApiError(action.error)}</p>}
  </article>;
}
export function SavedKnowledgeSearch(){
  const {user}=useAuth();
  if(!user)return null;
  return <OwnerKnowledgeSearch key={user.id}/>;
}
function OwnerKnowledgeSearch(){
  const [query,setQuery]=useState(""),[includeStale,setIncludeStale]=useState(false);
  const search=useMutation({mutationFn:(input:{query:string;includeStale:boolean})=>req("POST",root+"/search",input) as Promise<KnowledgeResult>});
  return (
    <div className="border rounded-lg p-3 space-y-2">
      <h2 className="font-semibold">Search your saved Life OS</h2><p className="text-xs text-muted-foreground">Search saved plans, milestones, projects, tasks, lessons, routines, assignment briefs and approved sources. Private reflections stay in their original views.</p>
      <form className="space-y-2" onSubmit={e=>{e.preventDefault();search.mutate({query:query.trim(),includeStale});}}><Input aria-label="Search saved knowledge" value={query} onChange={e=>setQuery(e.target.value)} maxLength={300} required placeholder="What are you looking for?"/><label className="flex gap-2 text-xs"><input type="checkbox" checked={includeStale} onChange={e=>setIncludeStale(e.target.checked)}/>Include historical unverified copies (clearly labeled)</label><Button type="submit" size="sm" disabled={search.isPending||!query.trim()}>Search saved records</Button></form>
      {search.isError&&<p role="alert" className="text-xs">{parseApiError(search.error)}</p>}
      {search.data&&<div className="space-y-2"><p className="text-xs">Results for “{search.variables?.query}” · {search.data.matching} matching records; up to 20 shown. {search.data.staleExcluded} stale matches excluded.</p>{search.data.hits.map(h=><article key={h.id} className="border-t pt-2"><Link href={h.href} className="text-sm font-medium underline break-words">{h.title}</Link><p className="text-xs text-muted-foreground">{h.kind} · {h.freshness}{h.capturedAt?" · "+new Date(h.capturedAt).toLocaleString():""}</p>{h.conflict&&<p className="text-xs font-medium">Similar source labels contain different versions; compare before merging.</p>}<p className="text-xs whitespace-pre-wrap break-words">{h.excerpt}</p></article>)}<p className="text-xs text-muted-foreground">{search.data.limitations}</p></div>}
    </div>
  );
}
function KnowledgeRegister({userId}:{userId:string}){
  const queryParam=new URLSearchParams(useSearch()).get("source"),[,navigate]=useLocation();
  const [provider,setProvider]=useState<KnowledgeProvider>("manual"),[title,setTitle]=useState(""),[content,setContent]=useState(""),[key,setKey]=useState(()=>crypto.randomUUID()),[fileId,setFileId]=useState(""),[owner,setOwner]=useState(""),[repo,setRepo]=useState(""),[kind,setKind]=useState<"issue"|"file">("issue"),[number,setNumber]=useState(""),[ref,setRef]=useState("main"),[filePath,setFilePath]=useState(""),[consent,setConsent]=useState(false),[bg,setBg]=useState(false),[err,setErr]=useState("");
  const register=useQuery<Register>({queryKey:[root,userId],queryFn:()=>req("GET",root),retry:false,refetchInterval:30000});
  const add=useMutation({mutationFn:(body:unknown)=>req("POST",root+"/sources",body),onSuccess:async(s:KnowledgeSource)=>{setTitle("");setContent("");setConsent(false);setKey(crypto.randomUUID());await refresh();navigate("/my-plan?view=knowledge&source="+s.id);}});
  const data=register.data,selected=queryParam&&data?.sources.find(s=>s.id===queryParam);
  return <section className="space-y-4" aria-label="Central knowledge">
    <SavedKnowledgeSearch key={userId}/>
    {register.isError&&<p role="alert" className="text-sm">Could not verify source registry. <Button size="sm" onClick={()=>register.refetch()}>Retry</Button></p>}
    {data&&<>
      <details className="border rounded-lg p-3"><summary className="cursor-pointer text-sm font-medium">Connect authorized sources</summary><div className="mt-3"><Connect connections={data.connections} userId={userId}/></div></details>
      <details className="border rounded-lg p-3"><summary className="cursor-pointer text-sm font-medium">Register a selected source</summary>
        <form className="mt-3 space-y-2" onSubmit={e=>{e.preventDefault();setErr("");const selector=provider==="manual"?{provider,key}:provider==="google_drive"?{provider,fileId}:provider==="gmail"?{provider,threadId:fileId}:kind==="issue"?{provider,owner,repo,kind,number:Number(number)}:{provider,owner,repo,kind,path:filePath,ref};const p=knowledgeSourceSchema.safeParse({selector,title,background:provider!=="manual"&&bg,consent,...(provider==="manual"?{content}:{})});if(!p.success){setErr(p.error.issues[0]?.message??"Choose a valid selected record.");return;}add.mutate(p.data);}}>
          <label className="block text-xs">Source type<select className={field} value={provider} onChange={e=>{setProvider(e.target.value as KnowledgeProvider);setConsent(false);setFileId("");}}>{knowledgeProviders.map(p=><option key={p} value={p}>{sourceProviderNames[p]}</option>)}</select></label>
          <label className="block text-xs">Source label<Input value={title} onChange={e=>setTitle(e.target.value)} maxLength={200} required/></label>
          {provider==="manual"?<label className="block text-xs">Approved private text (up to 40,000 characters)<textarea className={field} rows={6} value={content} onChange={e=>setContent(e.target.value)} maxLength={40000} required/></label>:provider==="google_drive"||provider==="gmail"?<label className="block text-xs">{provider==="google_drive"?"Exact Google file ID (not a URL)":"Exact Gmail thread ID (not a URL)"}<Input value={fileId} onChange={e=>setFileId(e.target.value)} required maxLength={200}/></label>:<>
            <label className="block text-xs">Repository owner<Input value={owner} onChange={e=>setOwner(e.target.value)} required/></label><label className="block text-xs">Repository name<Input value={repo} onChange={e=>setRepo(e.target.value)} required/></label>
            <label className="block text-xs">Record kind<select className={field} value={kind} onChange={e=>setKind(e.target.value as "issue"|"file")}><option value="issue">Issue / pull request</option><option value="file">Text file</option></select></label>
            {kind==="issue"?<label className="block text-xs">Issue number<Input type="number" min={1} value={number} onChange={e=>setNumber(e.target.value)} required/></label>:<><label className="block text-xs">File path<Input value={filePath} onChange={e=>setFilePath(e.target.value)} required/></label><label className="block text-xs">Branch, tag or commit<Input value={ref} onChange={e=>setRef(e.target.value)} required/></label></>}
          </>}
          <label className="flex gap-2 text-xs"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>I authorize this exact private snapshot or selected record. No external writes.</label>
          {provider!=="manual"&&<label className="flex gap-2 text-xs"><input type="checkbox" checked={bg} onChange={e=>setBg(e.target.checked)}/>Allow periodic read-only refresh (existing HQ worker must be enabled).</label>}
          <Button type="submit" size="sm" disabled={add.isPending||!consent}>Save selected source</Button>
          {(err||add.isError)&&<p role="alert" className="text-xs">{err||parseApiError(add.error)}</p>}
        </form>
      </details>
      <p className="text-xs text-muted-foreground">{data.sources.length} registered sources. {data.headquartersEnabled?"HQ check-ins are enabled.":"Background refresh requires enabling existing headquarters check-ins."}</p>
      {selected?<SourceDetail key={selected.id} id={selected.id} userId={userId} onDelete={()=>navigate("/my-plan?view=knowledge")}/>:queryParam?<p className="text-xs">Selected source not found.</p>:null}
      {data.sources.map(s=><Link key={s.id} href={"/my-plan?view=knowledge&source="+s.id} className="flex items-center justify-between gap-2 rounded-lg border p-3"><span className="text-sm font-medium break-words">{s.title}</span><span className="text-xs text-muted-foreground shrink-0">{s.stale?"Unverified":s.status}</span></Link>)}

    </>}
  </section>;
}
export function KnowledgeCenter(){const {user}=useAuth();return user?<KnowledgeRegister key={user.id} userId={user.id}/>:null;}
