
import { useSearch } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { findDestinations } from "@/features/home/components/HomeSearch";
import { JourneyLink,useJourneyNavigation,useJourneyScroll } from "@/lib/journey-navigation";
import { PageHeader } from "@/components/page-header";
import { usePageMeta } from "@/hooks/use-page-meta";



import {
  CheckSquare,
  Activity,
  Dumbbell,
  Utensils,
  BookOpen,
  Wallet,
  Users,
  UploadCloud,
  FileText,
  Sparkles,
  ChevronRight,
  Wrench,
} from "lucide-react";

// ─── Tool definitions ─────────────────────────────────────────────────────────

interface ToolDef {
  id: string;
  label: string;
  description: string;
  icon: typeof Wrench;
  iconColor: string;
  href: string;
  category: "daily" | "planning" | "reflection" | "import";
}

const TOOLS: ToolDef[] = [
  {id:"checkins",label:"Daily check-ins",description:"Check in, review suggestions and adjust your support.",href:"/home/tools?view=checkins",category:"daily",icon:Activity,iconColor:""},
  {id:"schedule",label:"Calendar",description:"See today, move an activity or open a saved event.",href:"/calendar",category:"daily",icon:CheckSquare,iconColor:""},
  {id:"tasks",label:"Tasks",description:"Add a task or pick up a step from a routine.",href:"/tasks",category:"daily",icon:CheckSquare,iconColor:""},
  {id:"routines",label:"Routines",description:"Choose a template and make it your own.",href:"/routines",category:"daily",icon:Activity,iconColor:""},
  {id:"growth",label:"Becoming Me",description:"Find something to learn and practice.",href:"/my-plan?view=learning",category:"reflection",icon:Sparkles,iconColor:""},
  {id:"master",label:"Master Life Plan",description:"Review the direction you’ve chosen and your next steps.",href:"/my-life",category:"planning",icon:FileText,iconColor:""},
  {id:"recovery",label:"Recovery",description:"Pick a rest or movement break.",href:"/recovery",category:"daily",icon:Activity,iconColor:""},
  {id:"shopping",label:"Shopping lists",description:"Add groceries or work from a meal plan.",href:"/shopping-list",category:"daily",icon:Utensils,iconColor:""},

  // Daily practice
  {
    id: "habits",
    label: "Habits",
    description: "Track and build the small actions that compound over time.",
    icon: CheckSquare,
    iconColor: "text-emerald-500",
    href: "/habits",
    category: "daily",
  },
  {
    id: "tracking",
    label: "Tracking",
    description: "Log mood, energy, and progress across your life dimensions.",
    icon: Activity,
    iconColor: "text-blue-500",
    href: "/tracking",
    category: "daily",
  },
  {
    id: "workout",
    label: "Movement",
    description: "Workouts, training logs, and recovery guidance.",
    icon: Dumbbell,
    iconColor: "text-orange-500",
    href: "/workout",
    category: "daily",
  },
  {
    id: "meal-prep",
    label: "Nourishment",
    description: "Meal planning, containers, and nutrition support.",
    icon: Utensils,
    iconColor: "text-teal-500",
    href: "/meal-prep",
    category: "daily",
  },
  // Planning
  {
    id: "plans",
    label: "Plans",
    description: "Build and manage structured sequences for your goals.",
    icon: FileText,
    iconColor: "text-violet-500",
    href: "/plans",
    category: "planning",
  },
  {
    id: "finances",
    label: "Finances",
    description: "Budget, spending awareness, and financial clarity.",
    icon: Wallet,
    iconColor: "text-amber-500",
    href: "/finances",
    category: "planning",
  },
  {
    id: "accountability",
    label: "Accountability",
    description: "Partner check-ins and shared commitments.",
    icon: Users,
    iconColor: "text-rose-500",
    href: "/accountability",
    category: "planning",
  },
  // Reflection
  {
    id: "journal",
    label: "Journal",
    description: "Capture thoughts, reflections, and daily observations.",
    icon: BookOpen,
    iconColor: "text-indigo-500",
    href: "/journal",
    category: "reflection",
  },
  // Import / data
  {
    id: "imports",
    label: "Import & Connect",
    description: "Bring in conversations, documents, and data from other tools.",
    icon: UploadCloud,
    iconColor: "text-sky-500",
    href: "/imports",
    category: "import",
  },
];

const CATEGORY_LABELS: Record<ToolDef["category"], string> = {
  daily: "Daily Practice",
  planning: "Planning & Structure",
  reflection: "Reflection",
  import: "Import & Connect",
};

export default function ToolsPage(){
  usePageMeta("Tools","Find a tool, check-in or setting.");
  const {user}=useAuth();
  const nav=useJourneyNavigation();
  const query = new URLSearchParams(useSearch()).get("find") ?? "";
  useJourneyScroll("directory:"+(user?.id??"guest")+nav.address);
  const matches=findDestinations(query,!!user);
  return <div>
    <PageHeader title="Tools & check-ins"/>
    <div className="dw-directory">
      <input type="search" aria-label="Find a tool or setting" placeholder="Find a tool or setting" value={query} onChange={e=>{
        const value=e.target.value;
        nav.replace(nav.address.split("?")[0]+(value?"?"+new URLSearchParams({find:value}):""));
      }}/>
      {query.trim()? <section aria-label="Matching tools">
        {!matches.length && <p role="status">No matches. Try a shorter phrase or clear the search.</p>}
        {matches.map(item=><JourneyLink key={item.path} href={item.path}><span>{item.name}</span><ChevronRight size={18}/></JourneyLink>)}
      </section> : <>
      <nav className="dw-nearby"><JourneyLink href="/dimensions">All 8 dimensions</JourneyLink><JourneyLink href="/settings">Settings</JourneyLink></nav>
      {Object.entries(CATEGORY_LABELS).map(([id,title])=><section key={id}><h2>{title}</h2>
        {TOOLS.filter(t=>t.category===id).map(t=><JourneyLink key={t.id} data-testid={"tools-section-"+t.id} href={t.href}>
          <t.icon size={20} aria-hidden="true"/><span>{t.label}<small>{t.description}</small></span><ChevronRight size={17}/>
        </JourneyLink>)}
      </section>)}
      <details><summary className="cursor-pointer py-3">More tools and settings</summary><section>
        {matches.filter(x=>!TOOLS.some(t=>t.href===x.path)&&!["/tools","/home/tools","/settings","/dimensions"].includes(x.path)).map(x=>
          <JourneyLink key={x.path} href={x.path}>{x.name}</JourneyLink>)}
      </section></details></>}
    </div>
  </div>;
}
