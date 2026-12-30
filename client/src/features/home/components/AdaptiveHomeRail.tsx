import {useState, type ReactNode} from "react";
import {JourneyLink} from "@/lib/journey-navigation";
import {useAuth} from "@/hooks/use-auth";
import {useSupportExperience} from "@/hooks/use-support-experience";
import {useExecutionSummary,useJourneyProjection,useTogetherProjection,useTransitionProjection} from "@/hooks/use-life-projections";
import {AdaptiveTransitionCard} from "@/components/adaptive-transition-card";
import {TransformationEntry} from "@/components/transformation-entry";
import {TogetherButton} from "@/components/together";
import {DWWorkStatus} from "@/components/life-plan-status";
import {HomeRail} from "./HomeRail";
import {hasSavedSession,rankHomeRail,railLabels,validRailPin,type RailId} from "../home-rail-policy";

export function AdaptiveHomeRail({reducedCapacity=false, setupCard}:{reducedCapacity?:boolean; setupCard?:ReactNode}){
  const {user}=useAuth();
  return user?<OwnerRail key={user.id} owner={user.id} reducedCapacity={reducedCapacity} setupCard={setupCard}/>:<>{setupCard}</>;
}

function OwnerRail({owner,reducedCapacity,setupCard}:{owner:string;reducedCapacity:boolean;setupCard?:ReactNode}){
  const support=useSupportExperience(owner);
  const transitions=useTransitionProjection(owner),journey=useJourneyProjection(owner),execution=useExecutionSummary(owner),together=useTogetherProjection(owner);
  const storageKey="dwai.home.rail.pin.v1:"+owner;
  const [pin,setPin]=useState<RailId|null>(()=>{try{const value=localStorage.getItem(storageKey);return validRailPin(value)?value:null;}catch{return null;}});
  const [saveError,setSaveError]=useState(false);
  const order=rankHomeRail({
    now:Date.now(),transitions:transitions.isError?undefined:transitions.data,
    journey:journey.isError?undefined:journey.data,execution:execution.isError?undefined:execution.data,
    session:together.isError?undefined:together.data,pin,reducedCapacity,setupAvailable:Boolean(setupCard),
  });
  const session= !together.isError && hasSavedSession(together.data) ? together.data?.session : null;
  const content={
    transition:transitions.isPending
      ? <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground" role="status">Loading your schedule…</p>
      : <AdaptiveTransitionCard compact/>,
    journey:journey.isPending?<p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground" role="status">Loading your saved journey…</p>:<TransformationEntry source="today"/>,
    resume:session?<section className="rounded-xl border bg-card p-4 space-y-2"><h3 className="font-semibold text-sm">Pick up where you left off</h3><p className="text-sm break-words">{session.plan.title}</p><p className="text-xs text-muted-foreground">{session.index < session.plan.steps.length
      ? `Saved step ${session.index + 1} of ${session.plan.steps.length}`
      : "Ready to report how it went"}</p><TogetherButton label="Resume with DW"/></section>:null,
    work:<DWWorkStatus compact/>,
    setup:setupCard,
    capacity:<section className="space-y-2 rounded-xl border border-primary/20 bg-card p-4">
      <h3 className="text-base font-semibold">Make room to reset</h3>
      <p className="text-sm text-muted-foreground">Pick one short practice or take a pause before returning to your plan.</p>
      <JourneyLink href="/recovery" className="inline-flex min-h-11 items-center text-sm font-medium text-primary">Choose a recovery practice</JourneyLink>
    </section>,
  };
  const rail=<>
    <HomeRail title="For you, from DW" testId="home-dw-carousel" ownerId={owner}>{order.map(id=><div key={id} data-testid={"home-rail-card-"+id}>{content[id]}</div>)}</HomeRail>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <details className="text-xs text-muted-foreground" data-testid="home-card-preferences">
        <summary className="min-h-11 cursor-pointer py-3">Customize cards</summary>
        <label className="flex flex-wrap items-center gap-2 px-1">First card (this device)
          <select aria-label="Preferred first home card" className="min-h-11 bg-background border rounded-md px-2" value={pin??""} onChange={e=>{
            const next=validRailPin(e.target.value)?e.target.value:null;
            setPin(next);
            try{if(next)localStorage.setItem(storageKey,next);else localStorage.removeItem(storageKey);setSaveError(false);}catch{setSaveError(true);}
          }}>
            <option value="">Automatic</option>
            {(["transition","journey","resume","work"] as const).map(id=><option key={id} value={id}>{railLabels[id]}</option>)}
          </select>
        </label>
        {saveError&&<p role="status" className="text-xs text-muted-foreground">Preference applies for this session only; device storage is unavailable.</p>}
      </details>
      {!session && <TogetherButton />}
    </div>
  </>;
  // Never auto-prompt when quiet or support state has not been verified.
  if(!support.verified || support.quiet)return <section className="space-y-1 rounded-xl border border-border/70 bg-card p-3" data-testid="home-quiet-rail">
    {!support.verified && <p role="status" className="text-xs text-muted-foreground">{support.isPending ? "Checking your support preferences…" : "Support preferences are temporarily unavailable."}</p>}
    <div className="flex flex-wrap items-center justify-between gap-x-3">
      <JourneyLink href="/calendar?view=agenda" className="inline-flex min-h-11 items-center text-sm text-primary">My schedule</JourneyLink>
      {session && <TogetherButton label="Resume with DW" />}
    </div>
    <details><summary className="min-h-11 cursor-pointer py-3 text-sm">Open my cards</summary>{rail}</details>
  </section>;
  return rail;
}
