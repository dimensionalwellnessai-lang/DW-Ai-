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

import type { ReactNode } from "react";
import { Link, useSearch } from "wouter";
import { isRouteEnabled } from "@/routes/registry";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useOperatingCycle } from "@/hooks/use-life-projections";
import { apiRequest } from "@/lib/queryClient";
import { JourneyLink, useJourneyNavigation, useJourneyScroll } from "@/lib/journey-navigation";
import { PlanWeekStatus, DWWorkStatus } from "@/components/life-plan-status";
import { SavedKnowledgeSearch } from "@/components/knowledge-center";
import { LIFE_AREA_LINKS, ORBIT_MODULES, type LifeDestination } from "@/config/navigation";
import { TogetherButton } from "@/components/together";
import { DWOrb } from "@/components/dw-orb";
import { TransformationEntry } from "@/components/transformation-entry";
import { PageHeader } from "@/components/page-header";
import { usePageMeta } from "@/hooks/use-page-meta";
import { Card, CardContent } from "@/components/ui/card";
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

// ─── Section definitions ──────────────────────────────────────────────────────

interface SectionDef {
  id: string;
  label: string;
  description: string;
  icon: typeof Target;
  iconColor: string;
  href: string;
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
    description: "Routines and repeatable practices.",
    icon: Repeat,
    iconColor: "text-blue-500",
    href: "/my-plan?view=routines",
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

// ─── Section card ─────────────────────────────────────────────────────────────

function SectionCard({ section }: { section: SectionDef }) {
  const Icon = section.icon;
  return (
    <li>
      <JourneyLink href={section.href} className="flex min-h-14 items-center gap-3 px-3 py-2" data-testid={`my-life-section-${section.id}`}>
        <Icon className={cn("size-5 shrink-0", section.iconColor)} aria-hidden="true" />
        <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{section.label}</span><span className="block text-xs text-muted-foreground">{section.description}</span></span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </JourneyLink>
    </li>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function MyLifePage() {
  usePageMeta("Master Life Plan", "Your core life system — focus points, paths, systems, plans, and projects.");
  const search = useSearch();
  const params = new URLSearchParams(search);
  const view = params.get("view") ?? "plan";
  const currentView = VIEWS.find(v => v.id === view)?.id ?? "plan";
  const selectedArea = ORBIT_MODULES.find(m => m.id === params.get("area"));
  const journey = useJourneyNavigation();

  const { user, hasKnownSession } = useAuth();
  const signInHref = "/login?" + new URLSearchParams({ returnTo: "/my-life" + (search ? "?" + search : "") });
  const reviewHref = isRouteEnabled("/weekly-review") ? "/weekly-review" : "/profile/progress";
  const cycle = useOperatingCycle(user?.id);
  const totals = cycle.isError ? undefined : cycle.data?.totals;
  const nextSource = cycle.isError ? undefined : cycle.data?.next;
  const focus = nextSource?.kind === "goal" ? { label: "Goal in focus", href: "/goals" } :
    nextSource?.kind === "project" ? { label: "Project in focus", href: `/plans/${encodeURIComponent(nextSource.id)}` } :
    nextSource?.kind === "life_project" ? { label: "Project in focus", href: `/life-system/project/${encodeURIComponent(nextSource.id)}` } : undefined;
  const { data: onboardingData } = useQuery<{ profile: any | null }>({
    queryKey: ["/api/onboarding/profile", user?.id],
    queryFn: async () => (await apiRequest("GET","/api/onboarding/profile")).json(),
    enabled: !!user?.id, staleTime: 300_000,
  });
  useJourneyScroll(`${user?.id ?? "guest"}:${journey.address}`, undefined, hasKnownSession && (!user || !cycle.isPending));

  const onboardingProfile = onboardingData?.profile ?? null;
  const direction = !cycle.isError && cycle.data?.direction ? cycle.data.direction : onboardingProfile?.generatedDirection;
  const pendingSuggestions = (onboardingProfile?.suggestedStructure ?? []) as Array<{
    id: string; type: string; title: string; status: string;
  }>;
  const hasPendingSuggestions = pendingSuggestions.some((s) => s.status === "pending");
  const hasOnlyDeferredSuggestions =
    !hasPendingSuggestions && pendingSuggestions.some((s) => s.status === "deferred");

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
        {/* AI suggestions pending banner */}
        {currentView === "plan" && hasPendingSuggestions && (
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
                onClick={() => journey.open("/voice-onboarding?review=1")}
                data-testid="button-review-suggestions"
              >
                Review suggestions
                <ArrowRight className="h-3 w-3 ml-1.5" />
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Set-aside suggestions banner */}
        {currentView === "plan" && hasOnlyDeferredSuggestions && (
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
                onClick={() => journey.open("/voice-onboarding?review=1")}
                data-testid="button-review-deferred-suggestions"
              >
                Review suggestions
                <ArrowRight className="h-3 w-3 ml-1.5" />
              </Button>
            </CardContent>
          </Card>
        )}

        {currentView === "plan" && <>
          <section className="space-y-4 rounded-2xl border border-border/70 bg-gradient-to-br from-primary/[0.1] via-card to-card p-4">
            <div className="flex items-start gap-3">
              <DWOrb size={64} state="idle" />
              <div className="min-w-0 flex-1 space-y-1">
                <h2 className="font-display text-xl font-semibold">Your direction</h2>
                {typeof direction === "string" && direction.trim() ? (
                  <p className="break-words whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{direction}</p>
                ) : (
                  <p className="text-sm text-muted-foreground">Keep the priorities and values you want to return to in your life map.</p>
                )}
                <JourneyLink href="/life-blueprint" className="inline-flex min-h-11 items-center gap-1 text-sm text-primary">
                  View life map <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </JourneyLink>
              </div>
            </div>
            <div className="flex flex-wrap justify-end items-center gap-2 border-t border-border/60 pt-2">
              <TogetherButton label="With DW" />
              <Button size="sm" variant="ghost" onClick={() => journey.open("/talk")} aria-label="Ask DW anything">Ask DW</Button>
            </div>
          </section>
          <TransformationEntry source="plan" />
          <section className="space-y-2" aria-labelledby="master-plan-week-heading">
            <div className="flex items-center justify-between">
              <h2 id="master-plan-week-heading" className="font-semibold text-base">This week</h2>
              <JourneyLink className="text-sm text-primary min-h-11 flex items-center" href="/calendar?view=week">Calendar</JourneyLink>
            </div>
            {nextSource && focus && <JourneyLink href={focus.href} className="flex min-h-14 items-center gap-3 rounded-xl border border-primary/25 bg-primary/[0.06] px-3 py-2">
              <Target className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0 flex-1"><span className="block text-xs text-muted-foreground">{focus.label}</span><span className="block break-words text-sm font-medium">{nextSource.title}</span></span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </JourneyLink>}
            {user ? <PlanWeekStatus summary /> : hasKnownSession && (
              <PrivatePlanNotice href={signInHref}>Sign in to see your saved week and outcomes.</PrivatePlanNotice>
            )}
            <DestinationList items={[{label:"Today’s agenda",href:"/calendar?view=agenda"},{label:"Routines and commitments",href:"/my-plan?view=routines"},{label:reviewHref === "/weekly-review" ? "Weekly review" : "Progress",href:reviewHref}]} />
          </section>
          <section className="space-y-3" aria-label="Plan tools">
            <div className="space-y-1">
              <h2 className="font-semibold text-base">Build and adjust your plan</h2>
              {totals && <p className="text-sm text-muted-foreground">{totals.activeGoals} active goals · {totals.activeProjects} active projects · {totals.activeHabits} active habits</p>}
            </div>
            <ul className="divide-y divide-border/60 rounded-xl border border-border/70 bg-card">
              {SECTIONS.map(section => <SectionCard key={section.id} section={section} />)}
            </ul>
            <details className="space-y-2 rounded-xl border border-border/70 p-3">
              <summary className="cursor-pointer text-sm font-medium">Planning horizons</summary>
              <DestinationList items={PLANNING_HORIZONS} />
            </details>
          </section>
        </>}
        {currentView === "areas" && <section className="space-y-4">
          {selectedArea ? <>
            <button type="button" onClick={() => journey.back("/my-life?view=areas")} className="inline-flex items-center min-h-11 text-sm text-primary">All life areas</button>
            <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-card p-4">
              <span className={cn("rounded-xl p-3", selectedArea.bg)}>
                <selectedArea.icon className={cn("h-5 w-5 shrink-0", selectedArea.color)} aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-xl font-semibold">{selectedArea.label}</h2>
                <p className="text-sm text-muted-foreground">{AREA_DESCRIPTIONS[selectedArea.id]}</p>
              </div>
            </div>
            <DestinationList items={LIFE_AREA_LINKS[selectedArea.id] ?? []} />
          </> : <>
            <JourneyLink href="/life-blueprint" className="flex items-center gap-4 rounded-2xl border border-border/70 bg-gradient-to-b from-primary/[0.08] to-card p-4">
              <div className="relative flex size-20 shrink-0 items-center justify-center" aria-hidden="true">
                <div className="absolute inset-0 rounded-full border border-primary/30" />
                <div className="absolute inset-2 rounded-full border border-primary/50" />
                <div className="absolute inset-4 rounded-full border border-primary/70" />
                <DWOrb size={35} state="idle" />
              </div>
              <div className="min-w-0 flex-1"><h2 className="text-sm font-semibold">Your life map</h2><p className="text-xs text-muted-foreground">Core · Expression · Creation</p></div>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </JourneyLink>
            <div className="space-y-2">
              <h2 className="font-semibold text-base">My life areas</h2>
              <div className="divide-y divide-border/60">
                {ORBIT_MODULES.map(m => <JourneyLink key={m.id} href={m.href} className="flex items-center gap-3 py-3 min-h-14 text-sm">
                  <span className={cn("rounded-xl p-3", m.bg)}><m.icon className={cn("h-5 w-5 shrink-0", m.color)} aria-hidden="true" /></span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-medium">{m.label}</span>
                    <span className="block text-xs text-muted-foreground">{AREA_DESCRIPTIONS[m.id]}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </JourneyLink>)}
              </div>
            </div>
          </>}
          <DestinationList items={[{label:"All shortcuts and life dimensions",href:"/zones"}]} />
        </section>}
        {currentView === "library" && <section className="space-y-4">
          {user ? <>
            <SavedKnowledgeSearch key={user.id} />
            <JourneyLink href="/my-plan?view=knowledge" className="flex items-center gap-3 p-3 min-h-12 rounded-xl border border-border bg-card text-sm"><Search className="w-5 h-5 text-muted-foreground" aria-hidden="true" />Saved knowledge<ChevronRight className="ml-auto w-4 h-4 text-muted-foreground" aria-hidden="true" /></JourneyLink>
          </> : hasKnownSession && <PrivatePlanNotice href={signInHref}>Sign in to search your saved Life OS.</PrivatePlanNotice>}
          <div className="space-y-2">
            <h2 className="font-semibold text-base">My records</h2>
            <DestinationList items={LIBRARY_RECORDS} />
          </div>
          <details className="space-y-2 rounded-xl border border-border/70 p-3">
            <summary className="cursor-pointer py-2 text-sm font-medium">Plans & resources</summary>
            <DestinationList items={LIBRARY_RESOURCES} />
          </details>
        </section>}
        {currentView === "review" && <section className="space-y-4">
          <JourneyLink href={reviewHref} className="flex items-center gap-4 py-3 border-b border-border/60">
            <DWOrb size={60} state="idle" />
            <div className="space-y-1"><h2 className="font-semibold text-base">What actually worked?</h2><p className="text-sm text-muted-foreground">{reviewHref === "/weekly-review" ? "Weekly review" : "Progress"}</p></div>
            <ChevronRight className="ml-auto h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </JourneyLink>
          <h2 className="font-semibold text-base">My life</h2>
          {user ? <PlanWeekStatus review summary /> : hasKnownSession && <PrivatePlanNotice href={signInHref}>Sign in to review your recorded outcomes and DW’s work.</PrivatePlanNotice>}
          <DestinationList items={REVIEW.filter(item => item.href === "/profile/progress" || item.href === "/journal")} />
          <h2 className="font-semibold text-base">DW’s responsibilities</h2>
          {user && <DWWorkStatus compact />}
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
const PLANNING_HORIZONS: LifeDestination[] = [
  { label: "Direction and values", href: "/values-rules-profile" },
  { label: "Becoming Me and ongoing development", href: "/my-plan?view=learning" },
  { label: "Prepare upcoming activities", href: "/calendar?view=agenda" },
  { label: "DW assignments and approvals", href: "/my-plan?view=assignments" },
];
const LIBRARY_RESOURCES: LifeDestination[] = [
  {label:"Life system document",href:"/life-system/document?from=library"},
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
const LIBRARY_RECORDS: LifeDestination[] = [
  {label:"Library",href:"/library"},
  {label:"Saved discoveries",href:"/feed?tab=saved"},
  {label:"Journal",href:"/journal"},
  {label:"Learning progress",href:"/profile/progress"},
  {label:"Preferences",href:"/settings"},
];
const REVIEW: LifeDestination[] = [
  {label:"Weekly review",href:"/weekly-review"},
  {label:"Progress",href:"/profile/progress"},
  {label:"DW assignments and approvals",href:"/my-plan?view=assignments"},
  {label:"System health and recovery",href:"/my-plan?view=health"},
  {label:"Support preferences and quiet mode",href:"/my-plan?view=support"},
  {label:"Journal and reflections",href:"/journal"},
];
function PrivatePlanNotice({ href, children }: { href: string; children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 p-3 text-sm">
    <p className="text-muted-foreground">{children}</p>
    <Button variant="outline" size="sm" asChild><Link href={href}>Sign in</Link></Button>
  </div>;
}

function DestinationList({ items }: {items: LifeDestination[]}) {
  return <ul className="divide-y divide-border/60 rounded-xl border border-border bg-card">
    {items.map(item => <li key={item.href}>
      <JourneyLink href={item.href} className="flex items-center justify-between gap-3 p-3 min-h-11 text-sm focus-visible:ring-2 focus-visible:ring-primary">
        {item.label}<ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
      </JourneyLink>
    </li>)}
  </ul>;
}
