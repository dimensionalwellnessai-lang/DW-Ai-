/**
 * Insights Dashboard - PR #3: Replaces old Life Dashboard
 * Shows analytics across all 8 life dimensions with goals, streaks, and weekly summaries.
 * Also shows AI-generated DW Insights (gated on JOURNAL_AUTOGEN flag).
 */
import { getDimensionById } from "@/lib/life-dimensions";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { usePageMeta } from "@/hooks/use-page-meta";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Flame,
  Target,
  Calendar,
  CheckCircle2,
  Sparkles,
  BookOpen,
  Tag,
  MessageCircle,
  Brain,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { ReadingCard, type ReadingCardData } from "@/features/home/components/ReadingCard";
import { PILLARS, PILLAR_BY_ID, LEGACY_TO_PILLAR_MAP, type PillarDefinition } from "../../../shared/lifeSystemTaxonomy";
import { format, startOfWeek, endOfWeek } from "date-fns";
import { useTrackFeature } from "@/hooks/use-ai-learning";
import { isFeatureEnabled } from "@/config/featureFlags";
import { useAuth } from "@/hooks/use-auth";
import { getQueryFn } from "@/lib/queryClient";

/** Resolve a stored assessment `dimension` (may be legacy or canonical) to a pillar id. */
function toPillarId(dim: string): string {
  return LEGACY_TO_PILLAR_MAP[dim] ?? dim;
}

// Use PillarDefinition as the local dimension type
type LifeDimension = PillarDefinition;
const LIFE_DIMENSIONS = PILLARS;
import { COPY } from "@/copy/en";
import { MilestoneMoment } from "@/components/milestone-moment";
import { insightMilestoneKey, hasMilestoneSeen, markMilestoneSeen } from "@/lib/milestone-storage";

interface DimensionAssessment {
  dimension: string;
  score: number;
  assessedAt: string;
}

interface Goal {
  id: string;
  title: string;
  progress: number;
  targetValue: number;
  wellnessDimension?: string;
  isActive: boolean;
}

interface Habit {
  id: string;
  title: string;
  streak: number;
}

interface Streak {
  id: string;
  streakType: string;
  currentStreak: number;
  longestStreak: number;
}

interface DwInsightItem {
  id: string;
  title: string;
  summary: string;
  insightLine?: string;
  quotes?: string[];
  theme?: string;
  tags?: string[];
  switchTag?: string;
  createdAt: string;
}

export default function InsightsDashboard() {
  usePageMeta("Insights", "Track your progress and discover patterns across all wellness dimensions.");
  useTrackFeature("insights");
  const dwInsightJournalEnabled = isFeatureEnabled("DW_INSIGHT_JOURNAL");
  const { user } = useAuth();
  const isLoggedIn = Boolean(user);
  const [selectedDimension, setSelectedDimension] = useState<PillarDefinition | null>(null);
  const [, navigate] = useLocation();

  // Fetch dimension assessments
  const { data: assessments = [] } = useQuery<DimensionAssessment[]>({
    queryKey: ['/api/life-dimension-assessments'],
  });

  // Fetch goals
  const { data: goals = [] } = useQuery<Goal[]>({
    queryKey: ['/api/goals'],
  });

  // Fetch habits
  const { data: habits = [] } = useQuery<Habit[]>({
    queryKey: ['/api/habits'],
  });

  // Fetch streaks
  const { data: streaks = [] } = useQuery<Streak[]>({
    queryKey: ['/api/streaks'],
  });

  // DW Intelligence Insights (flag-gated, auth only)
  const { data: dwInsightsData } = useQuery<DwInsightItem[] | null>({
    queryKey: ['/api/dw/insights'],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: isLoggedIn && dwInsightJournalEnabled,
    retry: false,
  });
  const dwInsights = dwInsightsData ?? [];

  // First-insight milestone: show once when insights are first populated
  const firstInsightKey = insightMilestoneKey("first");
  const [insightMilestoneDismissed, setInsightMilestoneDismissed] = useState(
    () => hasMilestoneSeen(firstInsightKey),
  );
  const showFirstInsightMilestone =
    dwInsightJournalEnabled &&
    isLoggedIn &&
    dwInsights.length > 0 &&
    !insightMilestoneDismissed;

  const handleInsightMilestoneDismiss = () => {
    markMilestoneSeen(firstInsightKey);
    setInsightMilestoneDismissed(true);
  };

  // Calculate overall balance — normalize legacy dimension ids to pillar ids
  const getLatestAssessmentByDimension = () => {
    const latestByDimension: Record<string, DimensionAssessment> = {};
    assessments.forEach(assessment => {
      const key = toPillarId(assessment.dimension);
      if (!latestByDimension[key] ||
          new Date(assessment.assessedAt) > new Date(latestByDimension[key].assessedAt)) {
        latestByDimension[key] = assessment;
      }
    });
    return latestByDimension;
  };

  const latestAssessments = getLatestAssessmentByDimension();
  const assessedDimensions = Object.keys(latestAssessments);
  const overallBalance = assessedDimensions.length > 0
    ? Math.round((assessedDimensions.reduce((sum, dim) => sum + latestAssessments[dim].score, 0) / assessedDimensions.length) * 20)
    : 0;

  // Calculate trend (compare to previous assessment)
  const getTrend = () => {
    let improved = 0;
    let declined = 0;
    
    LIFE_DIMENSIONS.forEach(dim => {
      // Match assessments by pillar id or legacy id mapping
      const dimAssessments = assessments.filter(a => toPillarId(a.dimension) === dim.id).sort((a, b) => 
        new Date(b.assessedAt).getTime() - new Date(a.assessedAt).getTime()
      );
      
      if (dimAssessments.length >= 2) {
        if (dimAssessments[0].score > dimAssessments[1].score) improved++;
        else if (dimAssessments[0].score < dimAssessments[1].score) declined++;
      }
    });
    
    if (improved > declined) return { direction: "up", percentage: 5 };
    if (declined > improved) return { direction: "down", percentage: -3 };
    return { direction: "neutral", percentage: 0 };
  };

  const trend = getTrend();

  // Get active goals
  const activeGoals = goals.filter(g => g.isActive);

  // Get top streaks
  const topStreaks = [...streaks].sort((a, b) => b.currentStreak - a.currentStreak).slice(0, 3);

  return (
    <div className="flex flex-col h-full bg-gradient-to-b from-background to-muted/20">
      <PageHeader title="Insights" />

      {/* DW opening line */}
      <p className="text-sm text-muted-foreground italic px-5 pt-3 pb-1" data-testid="text-dw-line-insights">
        {assessments.length === 0
          ? "Every check-in teaches you something — start here."
          : overallBalance >= 70
          ? `Life balance at ${overallBalance}% — you're building something real.`
          : overallBalance >= 40
          ? `Balance at ${overallBalance}% — there's room to grow, and you're already tracking it.`
          : "Seeing clearly is the first step — let's look at where you are."}
      </p>
      
      <div className="flex-1 overflow-auto">
        <div className="container max-w-6xl mx-auto p-4 space-y-6 page-enter">
        {/* Overview Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-primary" />
                  Life Balance
                </CardTitle>
                <CardDescription>Your overall wellness across all dimensions</CardDescription>
              </div>
              <div className="text-right">
                <div className="text-4xl font-bold">{overallBalance}%</div>
                <div className={`flex items-center justify-end gap-1 text-sm ${
                  trend.direction === "up" ? "text-green-500" : 
                  trend.direction === "down" ? "text-red-500" : "text-muted-foreground"
                }`}>
                  {trend.direction === "up" && <TrendingUp className="h-4 w-4" />}
                  {trend.direction === "down" && <TrendingDown className="h-4 w-4" />}
                  {trend.percentage !== 0 && `${trend.percentage > 0 ? "+" : ""}${trend.percentage}% this week`}
                  {trend.percentage === 0 && "No change"}
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Progress value={overallBalance} className="h-3" />
          </CardContent>
        </Card>

        {/* Dimensions Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {LIFE_DIMENSIONS.map(dimension => {
            const assessment = latestAssessments[dimension.id];
            const score = assessment ? assessment.score : 0;
            const percentage = Math.round(score * 20);

            return (
              <Card
                key={dimension.id}
                className="relative cursor-pointer hover-elevate active-elevate-2"
                data-testid={`card-dimension-${dimension.id}`}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedDimension(dimension)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedDimension(dimension); } }}
              >
                <CardContent className="pt-6">
                  <div className="flex flex-col items-center text-center gap-2">
                    <div
                      className="p-3 rounded-md"
                      style={{ background: `hsl(${dimension.color} / 0.12)` }}
                    >
                      <span
                        className="text-lg font-semibold"
                        style={{ color: `hsl(${dimension.color})` }}
                      >
                        {dimension.label.charAt(0)}
                      </span>
                    </div>
                    <p className="font-medium text-sm">{dimension.label}</p>
                    <div className="text-2xl font-bold">{percentage}%</div>
                    <Progress value={percentage} className="h-2 w-full" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Dimension Detail Dialog */}
        <Dialog open={!!selectedDimension} onOpenChange={(open) => { if (!open) setSelectedDimension(null); }}>
          <DialogContent className="max-w-md">
            {selectedDimension && (() => {
              const dimAssessment = latestAssessments[selectedDimension.id];
              const dimScore = dimAssessment ? dimAssessment.score : 0;
              const dimPercentage = Math.round(dimScore * 20);

              return (
                <>
                  <DialogHeader>
                    <div className="flex items-center gap-3">
                      <div
                        className="p-3 rounded-md"
                        style={{ background: `hsl(${selectedDimension.color} / 0.12)` }}
                      >
                        <span
                          className="text-lg font-semibold"
                          style={{ color: `hsl(${selectedDimension.color})` }}
                        >
                          {selectedDimension.label.charAt(0)}
                        </span>
                      </div>
                      <div>
                        <DialogTitle data-testid="text-dimension-title">{selectedDimension.label}</DialogTitle>
                        <DialogDescription>{selectedDimension.summary}</DialogDescription>
                      </div>
                    </div>
                  </DialogHeader>

                  <div className="space-y-4 pt-2">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">Current Score</span>
                        <span className="text-2xl font-bold" data-testid="text-dimension-score">{dimPercentage}%</span>
                      </div>
                      <Progress value={dimPercentage} className="h-3" />
                      {dimAssessment && (
                        <p className="text-xs text-muted-foreground">
                          Last assessed: {format(new Date(dimAssessment.assessedAt), "MMM d, yyyy")}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <p className="text-sm font-medium">Reflection</p>
                      <p className="text-sm text-muted-foreground italic">
                        "{selectedDimension.openingQuestion}"
                      </p>
                    </div>

                    <Button
                      className="w-full"
                      data-testid={`button-talk-dimension-${selectedDimension.id}`}
                      onClick={() => {
                        setSelectedDimension(null);
                        navigate(`/talk?topic=${encodeURIComponent(selectedDimension.label)}`);
                      }}
                    >
                      <MessageCircle className="h-4 w-4 mr-2" />
                      Talk with DW about {selectedDimension.label}
                    </Button>
                  </div>
                </>
              );
            })()}
          </DialogContent>
        </Dialog>

        {/* Tabs for detailed views */}
        <Tabs defaultValue={dwInsightJournalEnabled ? "dw-insights" : "goals"} className="w-full">
          <TabsList className={`grid w-full ${dwInsightJournalEnabled ? "grid-cols-4" : "grid-cols-3"}`}>
            {dwInsightJournalEnabled && (
              <TabsTrigger value="dw-insights">DW Insights</TabsTrigger>
            )}
            <TabsTrigger value="goals">Goals</TabsTrigger>
            <TabsTrigger value="streaks">Streaks</TabsTrigger>
            <TabsTrigger value="weekly">Weekly</TabsTrigger>
          </TabsList>

          {/* DW Intelligence Insights Feed */}
          {dwInsightJournalEnabled && (
            <TabsContent value="dw-insights" className="space-y-4">
              {showFirstInsightMilestone && (
                <div data-testid="insight-milestone">
                  <MilestoneMoment
                    type="first-journal"
                    onDismiss={handleInsightMilestoneDismiss}
                  />
                </div>
              )}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-primary" />
                    DW Insight Feed
                  </CardTitle>
                  <CardDescription>
                    {COPY.whySeeingThis.insights}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {!isLoggedIn ? (
                    <p className="text-muted-foreground text-center py-8">
                      Sign in to see your DW insights
                    </p>
                  ) : dwInsights.length === 0 ? (
                    <ReadingCard data={null} />
                  ) : (
                    dwInsights.map((insight) => {
                      // insightLine is a punchy 1-liner extracted from the conversation and
                      // makes a better headline than title. Title is the fallback for older
                      // records that pre-date the insightLine field.
                      const readingData: ReadingCardData = {
                        id: insight.id,
                        headline: insight.insightLine ?? insight.title,
                        summary: insight.summary,
                        category: insight.switchTag ?? insight.theme ?? undefined,
                        bullets: Array.isArray(insight.quotes)
                          ? (insight.quotes as string[])
                          : undefined,
                        tags: Array.isArray(insight.tags)
                          ? (insight.tags as string[])
                          : undefined,
                        switchTag: insight.switchTag ?? undefined,
                      };
                      return <ReadingCard key={insight.id} data={readingData} />;
                    })
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}

          <TabsContent value="goals" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-5 w-5" />
                  Active Goals
                </CardTitle>
                <CardDescription>{COPY.whySeeingThis.goals}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {activeGoals.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-foreground font-medium">{COPY.emptyStates.goals.title}</p>
                    <p className="text-muted-foreground text-sm mt-1">
                      {COPY.emptyStates.goals.body}
                    </p>
                  </div>
                ) : (
                  activeGoals.map(goal => {
                    const dimension = goal.wellnessDimension ? getDimensionById(goal.wellnessDimension) : null;
                    const progress = Math.round((goal.progress / goal.targetValue) * 100);
                    
                    return (
                      <div key={goal.id} className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{goal.title}</span>
                            {dimension && (
                              <Badge variant="outline" className={dimension.color}>
                                {dimension.label}
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-muted-foreground">
                              {progress}%
                            </span>
                            {progress > 50 && <TrendingUp className="h-4 w-4 text-green-500" />}
                          </div>
                        </div>
                        <Progress value={progress} className="h-2" />
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="streaks" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Flame className="h-5 w-5 text-orange-500" />
                  Current Streaks
                </CardTitle>
                <CardDescription>{COPY.whySeeingThis.streaks}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {topStreaks.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-foreground font-medium">{COPY.emptyStates.streaks.title}</p>
                    <p className="text-muted-foreground text-sm mt-1">
                      {COPY.emptyStates.streaks.body}
                    </p>
                  </div>
                ) : (
                  topStreaks.map(streak => (
                    <div key={streak.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <Flame className="h-6 w-6 text-orange-500" />
                        <div>
                          <p className="font-medium capitalize">{streak.streakType.replace("_", " ")}</p>
                          <p className="text-sm text-muted-foreground">
                            Longest: {streak.longestStreak} days
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold">{streak.currentStreak}</p>
                        <p className="text-sm text-muted-foreground">days</p>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="weekly" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  This Week's Summary
                </CardTitle>
                <CardDescription>
                  {format(startOfWeek(new Date()), "MMM d")} - {format(endOfWeek(new Date()), "MMM d, yyyy")}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 border rounded-lg">
                    <p className="text-sm text-muted-foreground">Assessments</p>
                    <p className="text-2xl font-bold">{assessedDimensions.length}/8</p>
                    <p className="text-xs text-muted-foreground">dimensions assessed</p>
                  </div>
                  <div className="p-4 border rounded-lg">
                    <p className="text-sm text-muted-foreground">Goals Progress</p>
                    <p className="text-2xl font-bold">{activeGoals.length}</p>
                    <p className="text-xs text-muted-foreground">active goals</p>
                  </div>
                </div>

                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="font-medium mb-2">Quick Stats</p>
                  <ul className="space-y-2 text-sm">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-green-500" />
                      <span>{habits.filter(h => h.streak > 0).length} habits with active streaks</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Target className="h-4 w-4 text-blue-500" />
                      <span>{activeGoals.filter(g => g.progress > 50).length} goals over 50% complete</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-purple-500" />
                      <span>Overall balance: {overallBalance}%</span>
                    </li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
      </div>
    </div>
  );
}

// ── DW Insights list component ───────────────────────────────────────────────

function DwInsightCard({ insight }: { insight: DwInsightItem }) {
  const [expanded, setExpanded] = useState(false);
  const date = typeof insight.createdAt === "number"
    ? new Date(insight.createdAt)
    : new Date(insight.createdAt);

  return (
    <Card className="border border-border/60">
      <CardContent className="pt-4 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="p-1.5 rounded-lg bg-violet-500/10 flex-shrink-0">
              <Brain className="h-4 w-4 text-violet-500" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-tight line-clamp-2">{insight.title}</p>
              {insight.theme && (
                <p className="text-[10px] text-violet-500/80 uppercase tracking-wide mt-0.5">{insight.theme}</p>
              )}
            </div>
          </div>
          <p className="text-[10px] text-muted-foreground flex-shrink-0 mt-0.5">
            {format(date, "MMM d")}
          </p>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed">{insight.summary}</p>

        {insight.tags && insight.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {insight.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] bg-violet-500/10 text-violet-600 dark:text-violet-400"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {insight.quotes && insight.quotes.length > 0 && (
          <>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              {expanded ? "Hide quotes" : `${insight.quotes.length} quote${insight.quotes.length !== 1 ? "s" : ""}`}
            </button>
            {expanded && (
              <div className="space-y-1.5 border-l-2 border-violet-500/30 pl-3">
                {insight.quotes.map((q, i) => (
                  <p key={i} className="text-xs text-muted-foreground italic">"{q}"</p>
                ))}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function DwInsightsList({ insights, isLoading }: { insights: DwInsightItem[]; isLoading: boolean }) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="rounded-xl border border-border/60 bg-card p-4 space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
          </div>
        ))}
      </div>
    );
  }

  if (insights.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center">
          <Brain className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground font-medium">No DW insights yet</p>
          <p className="text-xs text-muted-foreground mt-1">
            Chat with DW — insights will be generated automatically after meaningful exchanges.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {insights.map((insight) => (
        <DwInsightCard key={insight.id} insight={insight} />
      ))}
    </div>
  );
}
