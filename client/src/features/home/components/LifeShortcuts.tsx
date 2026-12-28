import { TogetherButton } from "@/components/together";
import { Dumbbell } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { CalendarDays, ListChecks, ClipboardList, BookOpen, FolderKanban, BriefcaseBusiness, CheckSquare, Target, BookOpenCheck, Activity } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/queryClient";
import { isRouteEnabled } from "@/routes/registry";
import type { ExecutionSummary } from "@shared/execution";

export function LifeShortcuts(){
  const {user}=useAuth();
  return user?<OwnerShortcuts key={user.id} userId={user.id}/>:null;
}
function OwnerShortcuts({userId}:{userId:string}){
  const summary=useQuery<ExecutionSummary>({queryKey:["/api/execution","summary",userId],queryFn:async()=>(await apiRequest("GET","/api/execution/summary")).json(),refetchInterval:60000,retry:false});
  const work=summary.data;
  const shortcuts=[
    {title:"Schedule",detail:"Today & upcoming",href:"/my-plan?view=agenda",Icon:CalendarDays},
    {title:"Routines",detail:"Habits & practice",href:"/my-plan?view=routines",Icon:ListChecks},
    {title:"My plans",detail:"Saved direction",href:"/my-plan",Icon:ClipboardList},
    {title:"Workouts",detail:"Videos, sets & rest timer",href:"/my-plan?view=movement",Icon:Dumbbell},
    {title:"Becoming Me",detail:"Lessons & progress",href:"/my-plan?view=learning",Icon:BookOpen},
    {title:"Projects",detail:"Active work",href:"/projects",Icon:FolderKanban},
    {title:"DW assignments",detail:work?work.awaitingApproval>0?work.awaitingApproval+" awaiting approval":work.blocked+work.cancelPending>0?work.blocked+work.cancelPending+" need attention":work.verifiedToday+" verified today":summary.isError?"Status unavailable":"Work & results",href:"/my-plan?view=assignments",Icon:BriefcaseBusiness},
    {title:"Tasks",detail:"Open responsibilities",href:isRouteEnabled("/tasks")?"/tasks":"/my-plan?view=routines",Icon:CheckSquare},
    {title:"Goals",detail:"Progress & priorities",href:"/goals",Icon:Target},
    {title:"Knowledge",detail:"Find saved information",href:"/my-plan?view=knowledge",Icon:BookOpenCheck},
    {title:"System health",detail:"Connections & recovery",href:"/my-plan?view=health",Icon:Activity}
  ];
  return <nav aria-label="Life headquarters shortcuts" className="space-y-2">
    <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-semibold">Your life at a glance</h2><TogetherButton/></div>
    <Link href="/my-plan?view=health#support-preferences" className="text-xs text-primary underline underline-offset-2">Support preferences &amp; quiet mode</Link>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{shortcuts.map(({title,detail,href,Icon})=>
      <Link href={href} key={title} className="flex items-start gap-2 rounded-xl border bg-card p-3 hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring min-w-0">
        <Icon className="h-4 w-4 mt-0.5 text-primary shrink-0" aria-hidden="true"/><span className="min-w-0"><span className="block text-xs font-semibold">{title}</span><span className="block text-[11px] text-muted-foreground">{detail}</span></span>
      </Link>)}</div>
  </nav>;
}
