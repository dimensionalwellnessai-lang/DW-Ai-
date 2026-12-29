import {useState} from "react";
import {Link} from "wouter";
import {useAuth} from "@/hooks/use-auth";
import {useSupportExperience} from "@/hooks/use-support-experience";
import {useExecutionSummary,useJourneyProjection,useTogetherProjection,useTransitionProjection} from "@/hooks/use-life-projections";
import {AdaptiveTransitionCard} from "@/components/adaptive-transition-card";
import {TransformationEntry} from "@/components/transformation-entry";
import {TogetherButton} from "@/components/together";
import {DWWorkStatus} from "@/components/life-plan-status";
import {HomeRail} from "./HomeRail";
import {hasSavedSession,rankHomeRail,railLabels,validRailPin,type RailId} from "../home-rail-policy";

export function AdaptiveHomeRail({reducedCapacity=false}:{reducedCapacity?:boolean}){
  const {user}=useAuth();
  return user?<OwnerRail key={user.id} owner={user.id} reducedCapacity={reducedCapacity}/>:null;
}

function OwnerRail({owner,reducedCapacity}:{owner:string;reducedCapacity:boolean}){
  const support=useSupportExperience(owner);
  const transitions=useTransitionProjection(owner),journey=useJourneyProjection(owner),execution=useExecutionSummary(owner),together=useTogetherProjection(owner);
  const storageKey="dwai.home.rail.pin.v1:"+owner;
  const [pin,setPin]=useState<RailId|null>(()=>{try{const value=localStorage.getItem(storageKey);return validRailPin(value)?value:null;}catch{return null;}});
  const [saveError,setSaveError]=useState(false);
  const order=rankHomeRail({
    now:Date.now(),transitions:transitions.isError?undefined:transitions.data,
    journey:journey.isError?undefined:journey.data,execution:execution.isError?undefined:execution.data,
    session:together.isError?undefined:together.data,pin,reducedCapacity,
  });
  const session= !together.isError && hasSavedSession(together.data) ? together.data?.session : null;
  const content={
    transition:transitions.isPending
      ? <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground" role="status">Loading your schedule…</p>
      : <AdaptiveTransitionCard/>,
    journey:journey.isPending?<p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground" role="status">Loading your saved journey…</p>:<TransformationEntry source="today"/>,
    resume:session?<section className="rounded-xl border bg-card p-4 space-y-2"><h3 className="font-semibold text-sm">Pick up where you left off</h3><p className="text-sm break-words">{session.plan.title}</p><p className="text-xs text-muted-foreground">{session.index < session.plan.steps.length
      ? `Saved step ${session.index + 1} of ${session.plan.steps.length}`
      : "Ready to report how it went"}</p><TogetherButton label="Resume with DW"/></section>:null,
    work:<DWWorkStatus compact/>,
  };
  const rail=<>
    <HomeRail title="For you, from DW" testId="home-dw-carousel">{order.map(id=><div key={id} data-testid={"home-rail-card-"+id}>{content[id]}</div>)}</HomeRail>
    <label className="flex flex-wrap items-center gap-2 px-1 text-xs text-muted-foreground">First card (this device)
      <select aria-label="Preferred first home card" className="min-h-9 bg-background border rounded-md px-2" value={pin??""} onChange={e=>{
        const next=validRailPin(e.target.value)?e.target.value:null;
        setPin(next);
        try{if(next)localStorage.setItem(storageKey,next);else localStorage.removeItem(storageKey);setSaveError(false);}catch{setSaveError(true);}
      }}>
        <option value="">Automatic</option>
        {(["transition","journey","resume","work"] as const).map(id=><option key={id} value={id}>{railLabels[id]}</option>)}
      </select>
    </label>
    {saveError&&<p role="status" className="text-xs text-muted-foreground">Preference applies for this session only; device storage is unavailable.</p>}
  </>;
  // Never auto-prompt when quiet or support state has not been verified.
  if(support.quiet||!support.verified)return <section className="border rounded-xl p-3 space-y-2 bg-card" data-testid="home-quiet-rail">
    <p className="text-sm font-medium">{support.quiet?"Quiet time":"Support preferences unavailable"}</p>
    <div className="flex gap-4 flex-wrap"><Link href="/my-plan?view=agenda" className="text-sm text-primary underline">My schedule</Link><Link href="/my-plan?view=support" className="text-sm text-primary underline">Support preferences</Link></div>
    <details><summary className="text-sm cursor-pointer">Open my cards</summary>{rail}</details>
  </section>;
  return rail;
}
