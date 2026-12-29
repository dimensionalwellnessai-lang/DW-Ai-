/**
 * My Life — the user's core life system.
 *
 * Spec 13 structure:
 *   Focus Points  — high-priority areas that matter most right now
 *   Paths         — ongoing directions of growth
 *   Systems       — repeatable operating structures
 *   Plans         — structured sequences with milestones and pacing
 *   Projects      — bounded initiatives with a defined outcome
 *
 * Route: /my-life
 */

import { Link, useLocation, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { LIFE_AREA_LINKS, ORBIT_MODULES, type LifeDestination } from "@/config/navigation";
import { TogetherButton } from "@/components/together";
import { DWOrb } from "@/components/dw-orb";
import { TransformationEntry } from "@/components/transformation-entry";
import { PageHeader } from "@/components/page-header";
import { usePageMeta } from "@/hooks/use-page-meta";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Target,
  TrendingUp,
  Repeat,
  FileText,
  FolderOpen,
  ChevronRight,
  Sparkles,
  ArrowRight,
  Search,
} from "lucide-react";
import type { Project } from "@shared/schema";

// ─── Section definitions ──────────────────────────────────────────────────────

interface SectionDef {
  id: string;
  label: string;
  description: string;
  icon: typeof Target;
  iconColor: string;
  href: string;
  badge?: string;
}

const SECTIONS: SectionDef[] = [
  {
    id: "focus-points",
    label: "Focus Points",
    description: "The few high-priority areas that matter most right now.",
    icon: Target,
    iconColor: "text-rose-500",
    href: "/goals",
  },
  {
    id: "paths",
    label: "Paths",
    description: "Ongoing directions of growth — health, stability, clarity.",
    icon: TrendingUp,
    iconColor: "text-emerald-500",
    href: "/life-blueprint",
  },
  {
    id: "systems",
    label: "Systems",
    description: "Repeatable structures that make follow-through easier.",
    icon: Repeat,
    iconColor: "text-blue-500",
    href: "/systems",
  },
  {
    id: "plans",
    label: "Plans",
    description: "Structured sequences with milestones and adaptive pacing.",
    icon: FileText,
    iconColor: "text-violet-500",
    href: "/plans",
  },
  {
    id: "projects",
    label: "Projects",
    description: "Bounded initiatives with a defined outcome and finish state.",
    icon: FolderOpen,
    iconColor: "text-amber-500",
    href: "/projects",
  },
];

// ─── Stat strip ───────────────────────────────────────────────────────────────

function StatPill({ label, value }: { label: string; value?: number }) {
  return (
    <div className="flex flex-col items-center gap-0.5 min-w-[56px]">
      <span className="text-lg font-semibold text-foreground leading-none">
        {value ?? "—"}
      </span>
      <span className="text-[10px] text-muted-foreground uppercase tracking-wide leading-none">
        {label}
      </span>
    </div>
  );
}

// ─── Section card ─────────────────────────────────────────────────────────────

function SectionCard({ section }: { section: SectionDef }) {
  const Icon = section.icon;
  return (
    <Link href={section.href}>
      <Card
        className="cursor-pointer transition-all duration-200 hover:shadow-md active:scale-[0.98]"
        data-testid={`my-life-section-${section.id}`}
      >
        <CardContent className="flex items-center gap-4 p-4">
          <div
            className={cn(
              "flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center bg-muted",
            )}
          >
            <Icon className={cn("h-5 w-5", section.iconColor)} aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-foreground">{section.label}</p>
              {section.badge && (
                <Badge variant="secondary" className="text-[10px] h-4 px-1.5">
                  {section.badge}
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
              {section.description}
            </p>
          </div>
          <ChevronRight className="flex-shrink-0 h-4 w-4 text-muted-foreground" aria-hidden="true" />
        </CardContent>
      </Card>
    </Link>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function MyLifePage() {
  usePageMeta("Master Life Plan", "Your core life system — focus points, paths, systems, plans, and projects.");
  const params = new URLSearchParams(useSearch());
  const view = params.get("view") ?? "plan";
  const currentView = VIEWS.find(v => v.id === view)?.id ?? "plan";
  const selectedArea = ORBIT_MODULES.find(m => m.id === params.get("area"));
  const [, setLocation] = useLocation();

  const { data: goals = [], isSuccess: goalsLoaded } = useQuery<{ title?: string; isActive?: boolean | null; progress?: number | null; targetValue?: number | null }[]>({
    queryKey: ["/api/goals"],
    staleTime: 60_000,
  });

  const { data: habits = [], isSuccess: habitsLoaded } = useQuery<{ isActive?: boolean }[]>({
    queryKey: ["/api/habits"],
    staleTime: 60_000,
  });

  const { data: projects = [], isSuccess: projectsLoaded } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
    staleTime: 60_000,
  });

  const { data: onboardingData } = useQuery<{ profile: any | null }>({
    queryKey: ["/api/onboarding/profile"],
    staleTime: 300_000,
  });

  const onboardingProfile = onboardingData?.profile ?? null;
  const pendingSuggestions = (onboardingProfile?.suggestedStructure ?? []) as Array<{
    id: string; type: string; title: string; status: string;
  }>;
  const hasPendingSuggestions = pendingSuggestions.some((s) => s.status === "pending");
  const hasOnlyDeferredSuggestions =
    !hasPendingSuggestions && pendingSuggestions.some((s) => s.status === "deferred");

  const activeGoals = goals.filter((g) => g.isActive !== false && (g.progress ?? 0) < (g.targetValue ?? 100)).length;
  const activeHabits = habits.filter((h) => h.isActive !== false).length;
  const activeProjects = projects.filter((p) => p.status === "active").length;

  return (
    <div className="w-full pb-28 max-w-lg mx-auto">
      <PageHeader title="Master Life Plan" showBack={false} />

      <div className="px-4 space-y-5">
        <nav aria-label="Master Life Plan views" className="grid grid-cols-4 border-b border-border/70">
          {VIEWS.map(v => (
            <Link key={v.id} href={v.id === "plan" ? "/my-life" : `/my-life?view=${v.id}`}
              aria-current={currentView === v.id ? "page" : undefined}
              data-testid={`master-plan-view-${v.id}`}
              className={cn("flex items-center justify-center text-center text-xs min-h-11 border-b-2 focus-visible:ring-2 focus-visible:ring-primary", currentView === v.id ? "border-primary text-primary font-semibold" : "border-transparent text-muted-foreground")}>
              {v.label}
            </Link>
          ))}
        </nav>
        <div className="flex justify-end items-center gap-2">
          <TogetherButton label="With DW" />
          <Button size="sm" variant="ghost" onClick={() => setLocation("/talk")} aria-label="Ask DW anything">Ask DW</Button>
        </div>

        {/* AI suggestions pending banner */}
        {hasPendingSuggestions && (
          <Card className="border-primary/25 bg-primary/5" data-testid="onboarding-suggestions-banner">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-primary/15 flex items-center justify-center shrink-0 mt-0.5">
                  <Sparkles className="h-4 w-4 text-primary" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground">DW has suggestions for you</p>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                    Based on your onboarding conversation, DW generated{" "}
                    {pendingSuggestions.filter((s) => s.status === "pending").length} suggestions for your Master Life Plan.
                    Review and accept what fits.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                className="w-full text-xs"
                onClick={() => setLocation("/voice-onboarding?review=1")}
                data-testid="button-review-suggestions"
              >
                Review suggestions
                <ArrowRight className="h-3 w-3 ml-1.5" />
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Set-aside suggestions banner */}
        {hasOnlyDeferredSuggestions && (
          <Card className="border-border bg-muted/40" data-testid="onboarding-deferred-banner">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0 mt-0.5">
                  <Sparkles className="h-4 w-4 text-muted-foreground" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-foreground">Your suggestions are saved</p>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                    You set aside the suggestions DW built from your conversation. They're here whenever
                    you're ready to review them.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="w-full text-xs"
                onClick={() => setLocation("/voice-onboarding?review=1")}
                data-testid="button-review-deferred-suggestions"
              >
                Review suggestions
                <ArrowRight className="h-3 w-3 ml-1.5" />
              </Button>
            </CardContent>
          </Card>
        )}

        {currentView === "plan" && <>
          <section className="flex gap-4 items-center py-3 border-b border-border/60">
            <DWOrb size={64} state="idle" />
            <div className="min-w-0 flex-1 space-y-2">
              <h2 className="font-semibold text-base">Your direction</h2>
              {typeof onboardingProfile?.generatedDirection === "string" && onboardingProfile.generatedDirection.trim() ? (
                <p className="text-sm text-muted-foreground whitespace-pre-wrap break-words">{onboardingProfile.generatedDirection}</p>
              ) : null}
              <Link href="/life-blueprint" className="inline-flex items-center gap-1 text-sm text-primary min-h-11">View life map <ChevronRight className="h-4 w-4" aria-hidden="true"/></Link>
            </div>
          </section>
          <TransformationEntry source="plan" />
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-base">This week</h2>
              <Link className="text-sm text-primary min-h-11 flex items-center" href="/calendar">Calendar</Link>
            </div>
            <DestinationList items={[{label:"Today's agenda",href:"/my-plan?view=agenda"},{label:"Routines and commitments",href:"/my-plan?view=routines"},{label:"Weekly review",href:"/weekly-review"}]} />
          </section>
          <Card>
            <CardContent className="py-4 px-4">
              <div className="flex items-center justify-around">
                <StatPill label="Focus" value={goalsLoaded ? activeGoals : undefined} />
                <div className="w-px h-8 bg-border" />
                <StatPill label="Projects" value={projectsLoaded ? activeProjects : undefined} />
                <div className="w-px h-8 bg-border" />
                <StatPill label="Habits" value={habitsLoaded ? activeHabits : undefined} />
              </div>
            </CardContent>
          </Card>
          <div className="space-y-3">
            {SECTIONS.map(section => <SectionCard key={section.id} section={section} />)}
          </div>
        </>}
        {currentView === "areas" && <section className="space-y-4">
          <Link href="/life-blueprint" className="block rounded-2xl border border-border p-4 text-center bg-card">
            <div className="relative w-44 h-44 mx-auto flex items-center justify-center" aria-hidden="true">
              <div className="absolute inset-0 rounded-full border border-primary/30" />
              <div className="absolute inset-5 rounded-full border border-primary/50" />
              <div className="absolute inset-10 rounded-full border border-primary/70" />
              <DWOrb size={55} state="idle" />
            </div>
            <h2 className="font-semibold text-sm">Your life map</h2>
            <p className="text-xs text-muted-foreground">Core · Expression · Creation</p>
          </Link>
          {selectedArea ? <>
            <Link href="/my-life?view=areas" className="inline-flex items-center min-h-11 text-sm text-primary">All life areas</Link>
            <h2 className="font-semibold text-base">{selectedArea.label}</h2>
            <DestinationList items={LIFE_AREA_LINKS[selectedArea.id] ?? []} />
          </> : <div className="space-y-2">
            <h2 className="font-semibold text-base">My life areas</h2>
            <div className="divide-y divide-border/60">
              {ORBIT_MODULES.map(m => <Link key={m.id} href={m.href} className="flex items-center gap-3 py-3 min-h-14 text-sm">
                <span className={cn("rounded-xl p-3", m.bg)}><m.icon className={cn("h-5 w-5 shrink-0", m.color)} aria-hidden="true" /></span>
                <span className="flex-1 min-w-0">
                  <span className="block font-medium">{m.label}</span>
                  <span className="block text-xs text-muted-foreground">{AREA_DESCRIPTIONS[m.id]}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>)}
            </div>
          </div>}
          <DestinationList items={[{label:"All shortcuts and life dimensions",href:"/zones"}]} />
        </section>}
        {currentView === "library" && <section className="space-y-4">
          <Link href="/my-plan?view=knowledge" className="flex items-center gap-3 p-3 min-h-12 rounded-xl border border-border bg-card text-sm"><Search className="w-5 h-5 text-muted-foreground" aria-hidden="true" />Saved knowledge<ChevronRight className="ml-auto w-4 h-4 text-muted-foreground" aria-hidden="true" /></Link>
          <h2 className="font-semibold text-base">Plans & resources</h2>
          <DestinationList items={LIBRARY.filter(item => item.href !== "/my-plan?view=knowledge" && item.href !== "/journal" && item.href !== "/library")} />
          <h2 className="font-semibold text-base">My records</h2>
          <DestinationList items={LIBRARY.filter(item => item.href === "/journal" || item.href === "/library")} />
        </section>}
        {currentView === "review" && <section className="space-y-4">
          <Link href="/weekly-review" className="flex items-center gap-4 py-3 border-b border-border/60">
            <DWOrb size={60} state="idle" />
            <div className="space-y-1"><h2 className="font-semibold text-base">What actually worked?</h2><p className="text-sm text-muted-foreground">Weekly review</p></div>
            <ChevronRight className="ml-auto h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </Link>
          <h2 className="font-semibold text-base">My life</h2>
          <DestinationList items={REVIEW.filter(item => item.href === "/profile/progress" || item.href === "/journal")} />
          <h2 className="font-semibold text-base">DW’s responsibilities</h2>
          <DestinationList items={REVIEW.filter(item => item.href !== "/weekly-review" && item.href !== "/profile/progress" && item.href !== "/journal")} />
        </section>}
      </div>
    </div>
  );
}

const VIEWS = [
  {id:"plan",label:"Plan"}, {id:"areas",label:"Life areas"}, {id:"library",label:"Library"}, {id:"review",label:"Review"},
];
const AREA_DESCRIPTIONS: Record<string, string> = {
  time: "Schedules, routines and transitions",
  mind: "Learning, reflection and emotional well-being",
  purpose: "Goals, projects and aspirations",
  body: "Movement, nutrition and health",
  habits: "Practice, systems and accountability",
  becoming: "Your personal transformation",
  story: "Reflections, knowledge and progress",
  identity: "Direction, values and the life map",
  world: "Relationships, resources and discovery",
};
const LIBRARY: LifeDestination[] = [
  {label:"Saved knowledge",href:"/my-plan?view=knowledge"},
  {label:"Library",href:"/library"},
  {label:"Journal",href:"/journal"},
  {label:"Life system document",href:"/life-system/document"},
  {label:"Learning and lessons",href:"/my-plan?view=learning"},
  {label:"Plans",href:"/plans"},
  {label:"Goals",href:"/goals"},
  {label:"Projects",href:"/projects"},
  {label:"Routines",href:"/my-plan?view=routines"},
  {label:"Finances",href:"/finances"},
  {label:"Movement resources",href:"/my-plan?view=movement"},
  {label:"Meals and recipes",href:"/meal-prep"},
  {label:"Shopping list",href:"/shopping-list"},
];
const REVIEW: LifeDestination[] = [
  {label:"Weekly review",href:"/weekly-review"},
  {label:"Progress",href:"/profile/progress"},
  {label:"DW assignments and approvals",href:"/my-plan?view=assignments"},
  {label:"System health and recovery",href:"/my-plan?view=health"},
  {label:"Support preferences and quiet mode",href:"/my-plan?view=support"},
  {label:"Journal and reflections",href:"/journal"},
];
function DestinationList({ items }: {items: LifeDestination[]}) {
  return <ul className="divide-y divide-border/60 rounded-xl border border-border bg-card">
    {items.map(item => <li key={item.href}>
      <Link href={item.href} className="flex items-center justify-between gap-3 p-3 min-h-11 text-sm focus-visible:ring-2 focus-visible:ring-primary">
        {item.label}<ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>)}
  </ul>;
}
