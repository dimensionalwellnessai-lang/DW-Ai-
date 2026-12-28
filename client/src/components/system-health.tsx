import { RecoveryCenter } from "./recovery-center";
import { useState } from "react";
import { Link } from "wouter";
import { useQuery,useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest,parseApiError,queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { knowledgeSummaryText,sourceProviderNames,type KnowledgeSummary,type ConnectedProvider,type WorkerCheck } from "@shared/knowledge";
import { executionSummaryText,executionProviders,providerNames,operationNames,registry,type ExecutionProvider,type ExecutionOperation,type ExecutionSummary } from "@shared/execution";
type Health={checkedAt:string;knowledge:KnowledgeSummary;execution:ExecutionSummary;headquarters:{enabled:boolean;lastReviewAt:string|null;reviewStale:boolean;lastError:string|null};executionBackground:boolean;executionPaused:boolean;calendar:{capturedAt:string;stale:boolean;live:boolean;eventCount:number}|null;connections:{provider:ConnectedProvider;configured:boolean;credentialStored:boolean}[];gatewayProviders:string[];workerChecks:(WorkerCheck&{stale:boolean})[];expiredExecutionLeases:number;notificationReceipts:{at:string;pushState:string}[];limitations:string};
function OwnerHealth({userId}:{userId:string}){
  const [provider,setProvider]=useState<ExecutionProvider>("perplexity"),[operation,setOperation]=useState<ExecutionOperation>("research"),[consent,setConsent]=useState(false);
  const q=useQuery<Health>({queryKey:["/api/knowledge","health",userId],queryFn:async()=>(await apiRequest("GET","/api/knowledge/health")).json(),refetchInterval:60000,retry:false});
  const check=useMutation({mutationFn:async()=>(await apiRequest("POST","/api/knowledge/workers/check",{provider,operation,confirmConnectionCheck:true})).json() as Promise<WorkerCheck>,onSettled:()=>queryClient.invalidateQueries({queryKey:["/api/knowledge","health",userId]})});
  const d=q.data;
  return <section className="space-y-3" aria-label="System health">
    <RecoveryCenter userId={userId}/>
    <div className="rounded-xl border p-3">
      <h2 className="font-semibold">Life OS system health</h2><p className="text-xs text-muted-foreground">Real saved evidence, not a promise that every service is working.</p><Button variant="outline" size="sm" onClick={()=>q.refetch()} disabled={q.isFetching}>Refresh status</Button>
    </div>
    {q.isError&&<p role="alert" className="text-sm">Health evidence unavailable. {parseApiError(q.error)}</p>}
    {d&&<>
      <p className="text-xs text-muted-foreground">Checked {new Date(d.checkedAt).toLocaleString()}</p>
      <div className="rounded-lg border p-3 space-y-2">
        <h3 className="text-sm font-medium">Background headquarters</h3><p className="text-sm">{!d.headquarters.enabled?"Off":d.headquarters.reviewStale?"Review is stale or not yet verified":"Recent review recorded"}</p>
        {d.headquarters.lastReviewAt&&<p className="text-xs">Last review: {new Date(d.headquarters.lastReviewAt).toLocaleString()}</p>}{d.headquarters.lastError&&<p role="status" className="text-xs">{d.headquarters.lastError}</p>}<Link href="/command-center" className="text-xs underline">Manage existing check-ins</Link>
        <h3 className="text-sm font-medium">Knowledge synchronization</h3><p className="text-xs">{knowledgeSummaryText(d.knowledge)}</p><Link href="/my-plan?view=knowledge" className="text-xs underline">Review selected sources</Link>
        {d.connections.map(c=><p key={c.provider} className="text-xs">{sourceProviderNames[c.provider]}: {!c.configured?"Not configured":c.credentialStored?"Credential saved — verify source readback":"Not connected"}</p>)}
        <h3 className="text-sm font-medium">Calendar continuity</h3><p className="text-xs">{d.calendar?d.calendar.stale?"Last calendar snapshot needs verification":d.calendar.live?"Last successful live read recorded":"Approved imported snapshot (not live)":"No approved calendar snapshot"}</p>{d.calendar&&<p className="text-xs">{new Date(d.calendar.capturedAt).toLocaleString()} · {d.calendar.eventCount} saved events</p>}
        <h3 className="text-sm font-medium">DW execution</h3><p className="text-xs">{executionSummaryText(d.execution)} {d.executionBackground?"Background authorized.":"Background off."} {d.executionPaused?"Paused.":""} {d.expiredExecutionLeases} expired leases awaiting reconciliation.</p><Link href="/my-plan?view=assignments" className="text-xs underline">Open assignment register</Link>
      </div>
      <div className="rounded-lg border p-3 space-y-2">
        <h3 className="font-medium text-sm">External worker readiness</h3>
        <p className="text-xs">Checks the owner-scoped zero-credit connection before any work is dispatched. A verified handshake is not a verified deliverable.</p>
        <label className="block text-xs">Worker<select className="w-full bg-background border rounded p-2" value={provider} onChange={e=>{const p=e.target.value as ExecutionProvider;setProvider(p);setOperation(registry[p][0]);setConsent(false);}}>{executionProviders.filter(p=>p!=="dw_local").map(p=><option key={p} value={p}>{providerNames[p]}{d.gatewayProviders.includes(p)?"":" (not configured)"}</option>)}</select></label>
        <label className="block text-xs">Operation<select className="w-full bg-background border rounded p-2" value={operation} onChange={e=>{setOperation(e.target.value as ExecutionOperation);setConsent(false);}}>{registry[provider].map(o=><option key={o} value={o}>{operationNames[o]}</option>)}</select></label>
        <label className="text-xs flex gap-2"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>Verify this exact connection only, no dispatch or credits.</label>
        <Button size="sm" disabled={!consent||check.isPending} onClick={()=>check.mutate()}>Check connection</Button>
        {check.isError&&<p role="alert" className="text-xs">{parseApiError(check.error)}</p>}
        {d.workerChecks.map(c=><div className="border-t pt-2 text-xs" key={c.provider+":"+c.operation}><p className="font-medium">{providerNames[c.provider as ExecutionProvider]??c.provider}: {c.operation} — {c.stale?"Needs recheck":c.state.replaceAll("_"," ")}</p><p>{new Date(c.checkedAt).toLocaleString()} · {c.limitation}</p></div>)}
      </div>
      <div className="rounded-lg border p-3 space-y-2"><h3 className="text-sm font-medium">Recent check-in receipts</h3>{d.notificationReceipts.length?d.notificationReceipts.map((r,i)=><p key={i} className="text-xs">{new Date(r.at).toLocaleString()} · {r.pushState.replaceAll("_"," ")} {r.pushState==="sent"?"(provider accepted, device receipt not confirmed)":""}</p>):<p className="text-xs">No saved background notification receipts.</p>}<p className="text-xs text-muted-foreground">{d.limitations}</p></div>
    </>}
  </section>;
}
export function SystemHealth(){const {user}=useAuth();return user?<OwnerHealth key={user.id} userId={user.id}/>:null;}
