import { DWOrb } from "@/components/dw-orb";
import { TogetherButton } from "@/components/together";
import { Dumbbell } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { CalendarDays, ListChecks, ClipboardList, BookOpen, FolderKanban, BriefcaseBusiness, CheckSquare, Target, BookOpenCheck, Activity, Utensils, ShoppingBag, Wallet, NotebookPen, Compass, Settings, Heart, Network } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/queryClient";
import { isRouteEnabled } from "@/routes/registry";
import type { ExecutionSummary } from "@shared/execution";

export function LifeShortcuts(){
  const {user}=useAuth();
  return user?<OwnerShortcuts key={user.id} userId={user.id}/>:null;
}
function OwnerShortcuts({userId}:{userId:string}){
  const [,navigate]=useLocation();
  const summary=useQuery<ExecutionSummary>({queryKey:["/api/execution","summary",userId],queryFn:async()=>(await apiRequest("GET","/api/execution/summary")).json(),refetchInterval:60000,retry:false});
  const work=summary.data;
  const groups=[
    {title:"Plan & priorities",items:[
    {title:"Schedule",detail:"Today & upcoming",href:"/my-plan?view=agenda",Icon:CalendarDays},
    {title:"Routines",detail:"Habits & practice",href:"/my-plan?view=routines",Icon:ListChecks},
    {title:"My plans",detail:"Saved direction",href:"/my-plan",Icon:ClipboardList},
    {title:"Projects",detail:"Active work",href:"/projects",Icon:FolderKanban},
    {title:"Life Blueprint",detail:"Values, dimensions & direction",href:"/life-blueprint",Icon:Network},
    {title:"Tasks",detail:"Open responsibilities",href:isRouteEnabled("/tasks")?"/tasks":"/my-plan?view=routines",Icon:CheckSquare},
    {title:"Goals",detail:"Progress & priorities",href:"/goals",Icon:Target},
    ]},
    {title:"Daily living",items:[
    {title:"Becoming Me",detail:"Lessons & progress",href:"/my-plan?view=learning",Icon:BookOpen},
    {title:"Workouts",detail:"Videos, sets & rest timer",href:"/my-plan?view=movement",Icon:Dumbbell},
    {title:"Meals",detail:"Meal plans & cooking",href:"/meal-prep",Icon:Utensils},
    {title:"Shopping",detail:"Your lists",href:"/shopping-list",Icon:ShoppingBag},
    {title:"Finances",detail:"Budget & money",href:"/finances",Icon:Wallet},
    {title:"Spiritual practice",detail:"Meditation & reflection",href:"/spiritual",Icon:Heart},
    {title:"Journal",detail:"Private reflections",href:"/journal",Icon:NotebookPen},
    ]},
    {title:"Knowledge, discovery & support",items:[
    {title:"DW assignments",detail:work?work.awaitingApproval>0?work.awaitingApproval+" awaiting approval":work.blocked+work.cancelPending>0?work.blocked+work.cancelPending+" need attention":work.verifiedToday+" verified today":summary.isError?"Status unavailable":"Work & results",href:"/my-plan?view=assignments",Icon:BriefcaseBusiness},
    {title:"Knowledge",detail:"Find saved information",href:"/my-plan?view=knowledge",Icon:BookOpenCheck},
    {title:"Discovery",detail:"The Current",href:"/feed",Icon:Compass},
    {title:"Relationships",detail:"Social connection",href:"/relationships",Icon:Heart},
    {title:"System health",detail:"Connections & recovery",href:"/my-plan?view=health",Icon:Activity},
    {title:"Settings",detail:"Privacy & preferences",href:"/settings",Icon:Settings}
    ]}
  ];
  return <nav aria-label="Life headquarters shortcuts" className="space-y-3" data-testid="life-hq-shortcuts">
    <section className="rounded-2xl border border-border bg-card p-4 space-y-2" aria-label="Your companion" data-testid="home-companion">
      <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><DWOrb size={40} state="idle" onTap={()=>navigate("/talk")}/><h2 className="font-semibold text-sm">Your companion</h2></div><TogetherButton/></div>
      <p className="text-xs text-muted-foreground">Choose a guided activity, learn, talk, or just spend time together.</p>
      <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-primary">
        <Link href="/talk" className="underline underline-offset-2">Talk to DW</Link>
        <Link href="/my-plan?view=support" className="underline underline-offset-2">Support preferences &amp; quiet mode</Link>
      </div>
    </section>
    <h2 className="text-base font-semibold">My Life OS</h2>
    {groups.map(group=><section key={group.title} aria-label={group.title} className="space-y-2">
      <h3 className="text-xs font-medium text-muted-foreground">{group.title}</h3>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{group.items.map(({title,detail,href,Icon})=>
        <Link href={href} key={title} className="flex items-start gap-2 rounded-xl border bg-card p-3 hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring min-w-0 min-h-[52px]">
          <Icon className="h-4 w-4 mt-0.5 text-primary shrink-0" aria-hidden="true"/><span className="min-w-0"><span className="block text-xs font-semibold">{title}</span><span className="block text-[11px] text-muted-foreground">{detail}</span></span>
        </Link>)}</div>
    </section>)}
  </nav>;
}
