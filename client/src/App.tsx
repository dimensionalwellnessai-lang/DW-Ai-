import { useSupportExperience } from "@/hooks/use-support-experience";
import { TogetherHost } from "@/components/together";
import { useState, useEffect, useSyncExternalStore, lazy, Suspense, Component, type ErrorInfo, type ReactNode } from "react";
import { Switch, Route, useLocation, useSearch, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { onlineManager, QueryClientProvider, useIsMutating } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/lib/theme-provider";
import { SplashScreen, useSplashScreen } from "@/components/splash-screen";
import { isRouteEnabled } from "@/routes/registry";
import { TutorialProvider, useTutorial } from "@/contexts/tutorial-context";
import { TutorialOverlay } from "@/components/tutorial-overlay";
import { SyncTray } from "@/components/sync-tray";
import { BottomNav } from "@/components/bottom-nav";

import { FirstTimeAgreement, hasAcceptedTerms } from "@/components/first-time-agreement";
import { EVENTS, trackEvent, trackNewDayOpen } from "@/lib/analytics";
import { apiRequest } from "@/lib/queryClient";
import { isDemoMode, exitDemoMode } from "@/lib/demo-mode";
import { deepLinkService } from "@/lib/deep-link-service";
import {
  isOnboardingComplete,
  getOnboardingRoute,
  getOnboardingRouteVersion,
  getHomeDestination,
  getOnboardingReturnPath,
  isCalendarEntryPath,
  isOnboardingReturnPath,
  isSetupSurface,
} from "@/lib/onboarding";
import { computeLifecycleState } from "@/lib/lifecycle";
import { InteractiveTourProvider, useInteractiveTour } from "@/components/interactive-tour-context";
import { InteractiveTour } from "@/components/interactive-tour";
import { ReminderBanner } from "@/components/reminder-banner";
import { UsernameSetupModal } from "@/components/username-setup-modal";
import { useAuth } from "@/hooks/use-auth";
import { isFeatureEnabled } from "@/config/featureFlags";
import { hydrateLanguageFromServer } from "@/lib/i18n";
import { AccountabilityCheckIn } from "@/components/accountability-check-in";
import "@/features/home/lake-home.css";
import "@/features/lake/scene.css";
import "@/features/lake/continuity.css";
import "@/features/lake/entry.css";
import { isPlanningPage } from "@/features/lake/planning";
import { Ask } from "@/features/lake/Scene";
import { isBundledIOS } from "@/lib/bundled-ios";
import { Brand } from "@/features/lake/Brand";
import { homeDaypart, useHomeClock } from "@/features/home/home-daypart";
const LakeHome = lazy(() => import("@/features/lake/Home"));
const LifeSpace = lazy(() => import("@/features/lake/LifeSpace"));

// ── Page-level ErrorBoundary ──────────────────────────────────────────────────
// Catches rendering exceptions inside any page component and shows a calm
// recovery screen instead of a blank white crash.
interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class PageErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Non-fatal: log for debugging; avoid exposing stack to the user
    console.error("[ErrorBoundary] Uncaught render error:", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center gap-4">
          <p className="text-lg font-semibold text-foreground">Something went wrong</p>
          <p className="text-sm text-muted-foreground max-w-xs">
            DW ran into an unexpected issue. Tap below to reload — your data is safe.
          </p>
          <button
            className="mt-2 px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium"
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.href = "/";
            }}
          >
            Return home
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// ── Lazy-loaded page components ───────────────────────────────────────────────
// All page-level components are loaded on demand to minimize the initial JS
// bundle. The Suspense boundary in AppContent shows a lightweight fallback
// while each page chunk is fetched the first time.

const LoginPage = lazy(() =>
  import("@/components/auth/login-page").then((m) => ({ default: m.LoginPage })),
);
const TalkItOutPage = lazy(() =>
  import("@/pages/talk-it-out").then((m) => ({ default: m.TalkItOutPage })),
);
const ResetPasswordPage = lazy(() => import("@/pages/reset-password"));
const AccountDeletePage = lazy(() => import("@/pages/account-delete"));
const SubscriptionPage = lazy(() => import("@/pages/subscription"));
const CheckoutPage = lazy(() => import("@/pages/checkout"));
const EnhancedOnboardingPage = lazy(() => import("@/pages/enhanced-onboarding"));
const VoiceOnboardingPage = lazy(() => import("@/pages/voice-onboarding"));
const RoleMapPage = lazy(() => import("@/pages/role-map"));
const CommunityPage = lazy(() => import("@/pages/community"));
const GroupChallengesPage = lazy(() => import("@/pages/group-challenges"));
const MyLevelPage = lazy(() => import("@/pages/my-level"));
const CalendarPlansPage = lazy(() =>
  import("@/pages/calendar-plans").then((m) => ({ default: m.CalendarPlansPage })),
);
const DailySchedulePage = lazy(() => import("@/pages/daily-schedule"));
const WeekSchedulePage = lazy(() => import("@/pages/week-schedule"));
const WorkoutPage = lazy(() => import("@/pages/workout"));
const MyPlanPage = lazy(() => import("@/pages/my-plan"));
const WorkoutAnalyticsPage = lazy(() => import("@/pages/workout-analytics"));
const HealthDataPage = lazy(() => import("@/pages/health-data"));
const WearableManagerPage = lazy(() => import("@/pages/wearable-manager"));
const RecoveryPage = lazy(() =>
  import("@/pages/recovery").then((m) => ({ default: m.RecoveryPage })),
);
const SpiritualPage = lazy(() => import("@/pages/spiritual"));
const AstrologyPage = lazy(() => import("@/pages/astrology"));
const FeedPage = lazy(() => import("@/pages/feed"));
const EnergyTransmutationPage = lazy(() => import("@/pages/energy-transmutation"));
const ChallengesPage = lazy(() =>
  import("@/pages/challenges").then((m) => ({ default: m.ChallengesPage })),
);
const RoutinesPage = lazy(() => import("@/pages/routines"));
const RoutineTemplateDetailPage = lazy(() => import("@/pages/routine-template-detail"));
const RoutineDetailPage = lazy(() => import("@/pages/routine-detail"));
const MealPrepPage = lazy(() => import("@/pages/meal-prep"));
const ShoppingListPage = lazy(() => import("@/pages/shopping-list"));
const CookSessionPage = lazy(() => import("@/pages/cook-session"));
const FinancesPage = lazy(() => import("@/pages/finances"));
const FeedbackPage = lazy(() => import("@/pages/feedback"));
const WeeklyCheckinPage = lazy(() => import("@/pages/weekly-checkin"));
const JournalPage = lazy(() => import("@/pages/journal"));
const SettingsPage = lazy(() =>
  import("@/pages/settings").then((m) => ({ default: m.SettingsPage })),
);
const AppTourPage = lazy(() => import("@/pages/app-tour"));
const ToursHubPage = lazy(() => import("@/pages/tours-hub"));
import { TasksPage } from "@/pages/tasks";
import PlansPage from "@/pages/plans";
import ProjectsPage from "@/pages/projects";
import PlanDetailPage from "@/pages/plan-detail";
import PlanBuilderPage from "@/pages/plan-builder";
import ElevationPlanPage from "@/pages/elevation-plan";
import PlanHistoryPage from "@/pages/plan-history";
import WeeklyReviewPage from "@/pages/weekly-review";
import ScheduleReviewPage from "@/pages/schedule-review";
import ImportPage from "@/pages/import";
import ImportsPage from "@/pages/imports";
import ImportsNewPage from "@/pages/imports-new";
import LifeSystemImportPage from "@/pages/life-system-import";
import ExportPage from "@/pages/export";
import CalendarMonthPage from "@/pages/calendar-month";
import CalendarSchedulePage from "@/pages/calendar-schedule";
import { BlueprintPage } from "@/pages/blueprint";
import TrainingSystemPage from "@/pages/systems/training";
import WakeUpSystemPage from "@/pages/systems/wake-up";
import WindDownSystemPage from "@/pages/systems/wind-down";
import DevRoutesPage from "@/pages/dev-routes";
import NotFound404Page from "@/pages/not-found-404";
import PrivacyTermsPage from "@/pages/privacy-terms";
import SwitchTrainingPage from "@/pages/switch-training";
import SwitchboardIntakePage from "@/pages/switchboard-intake";
const SharedAttentionPage = lazy(() => import("@/pages/shared-attention"));
const DimensionOverviewPage = lazy(() => import("@/pages/dimension-overview"));
import PlanPage from "@/pages/plan-page";
import MyProgressPage from "@/pages/my-progress";
import AdminAnalyticsPage from "@/pages/admin-analytics";
import MoodTrackerPage from "@/pages/mood-tracker";
import HomeCommandCenter from "@/features/home/home-command-center";
import LifeBlueprintV2Page from "@/pages/life-blueprint-v2";
import InsightsDashboard from "@/pages/insights";
import WellnessPreferencesPage from "@/pages/wellness-preferences";
import ValuesRulesProfilePage from "@/pages/values-rules-profile";
import { DwLearnsPage } from "@/pages/dw-learns";
import TrackingPage from "@/pages/tracking";
import GoalsPage from "@/pages/goals";
import HabitsPage from "@/pages/habits";
import AccountabilityPage from "@/pages/accountability";
import AccountabilitySettingsPage from "@/pages/accountability-settings";
import AcceptInvitePage from "@/pages/accept-invite";
import SupportReportPage from "@/pages/support-report";
import ExpandMyWeekPage from "@/pages/expand-my-week";
import PaywallPage from "@/pages/paywall";
import CosmicHubPage from "@/pages/cosmic";
import ActionCenterPage from "@/pages/action-center";
import VoiceModePage from "@/pages/voice-mode";
import DayStartPage from "@/pages/day-start";
const LibraryPage = lazy(() => import("@/pages/library"));
const ZonesPage = lazy(() => import("@/pages/zones/index"));
const ZoneDetailPage = lazy(() => import("@/pages/zones/zone-detail"));
const RelationshipsPage = lazy(() => import("@/pages/relationships"));
const LifeSystemPage = lazy(() => import("@/pages/life-system"));
const LifeSystemDocumentPage = lazy(() => import("@/pages/life-system-document"));
const LifeSystemPillarDetailPage = lazy(() => import("@/pages/life-system-pillar-detail"));
const LifeSystemProjectDetailPage = lazy(() => import("@/pages/life-system-project-detail"));
const LifeSystemOnboardingPage = lazy(() => import("@/pages/life-system-onboarding"));
// Spec 13 primary section hub pages
const MyLifePage = lazy(() => import("@/pages/my-life"));
const GuidancePage = lazy(() => import("@/pages/guidance"));
const GuidanceConversationsPage = lazy(() => import("@/pages/guidance-conversations"));
const ToolsPage = lazy(() => import("@/pages/tools"));
const WelcomeBackPage = lazy(() => import("@/pages/welcome-back"));

function isReturningUser(): boolean {
  try {
    // First check if setup was skipped - skipped users are NOT returning
    const data = localStorage.getItem("dw_guest_data");
    if (data) {
      const parsed = JSON.parse(data);
      const profile = parsed.profileSetup;
      // If skipped, never treat as returning
      if (profile?.skipped) return false;
      // If completed (not skipped), treat as returning
      if (profile?.completedAt) return true;
    }
    
    // Check explicit returning flag (set on setup completion)
    if (localStorage.getItem("dw:isReturning") === "1") return true;
    
    // Check if activated (took a meaningful action)
    if (localStorage.getItem("dw:activatedAt")) return true;
  } catch {}
  return false;
}

function wasSetupSkipped(): boolean {
  try {
    const data = localStorage.getItem("dw_guest_data");
    if (data) {
      const parsed = JSON.parse(data);
      return !!parsed.profileSetup?.skipped;
    }
  } catch {}
  return false;
}

// ---------------------------------------------------------------------------
// Route-level helpers
// ---------------------------------------------------------------------------

function FirstRunGuard({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const search = useSearch();
  const { user, isLoading, isFetching, hasKnownSession, sessionUnavailable, refetch } = useAuth();
  const setupComplete = !!user?.onboardingCompleted || isOnboardingComplete(user?.id);

  // Explicit auth routes must be reachable on a fresh device, before setup.
  if (["/login", "/reset-password", "/privacy-terms", "/support/report"].includes(location)) {
    return <>{children}</>;
  }
  if (isLoading) return <PageLoadingFallback />;
  if (sessionUnavailable && !hasKnownSession && !isDemoMode()) {
    return (
      <section className="mx-auto max-w-md space-y-4 p-6" aria-labelledby="connection-title">
        <h1 id="connection-title" className="text-xl font-semibold">Can’t verify your session</h1>
        <p role="status" className="text-sm text-muted-foreground">
          Check your connection and try again to open your saved plan.
        </p>
        <button type="button" className="min-h-11 rounded-md border px-4" disabled={isFetching} onClick={() => void refetch()}>
          {isFetching ? "Checking connection…" : "Try again"}
        </button>
      </section>
    );
  }
  
  // The invite page handles sign-in and must be reachable before onboarding.
  if (location === "/account/delete" || /^\/accountability\/accept-invite\/[^/]+$/.test(location)) {
    return <>{children}</>;
  }

  // Normalize the older Month link before the canonical Calendar entry guard.
  if (location === "/calendar/month" && isRouteEnabled("/calendar")) return <>{children}</>;

  // These views can explain sign-in before onboarding without reading owned data.
  const routeParams = new URLSearchParams(search);
  const savedMealLink = location === "/meal-prep" && (routeParams.has("plan") || routeParams.has("selected"));
  if (!user && hasKnownSession && (isCalendarEntryPath(location) || savedMealLink)) return <>{children}</>;

  // /paywall is accessible after onboarding redirect — don't gate it (allow query params too)
  if (location.startsWith("/paywall") || location.startsWith("/upgrade")) {
    return <>{children}</>;
  }
  
  // Spec 13: conversational onboarding is the primary flow at /voice-onboarding.
  // /onboarding (life-system wizard) is kept as an alternative; /enhanced-onboarding now redirects to /voice-onboarding.
  const onboardingRoutes = ["/onboarding", "/enhanced-onboarding", "/voice-onboarding"];
  const isOnOnboardingRoute = onboardingRoutes.includes(location);

  // The device-only guest already chose local tools. Online setup would
  // offer unavailable sign-in and live voice, and Skip would open chat.
  // Keep actual onboarding state untouched for future connected sessions.
  if (isBundledIOS()) {
    return isOnOnboardingRoute ? <Redirect to="/command-center" replace /> : <>{children}</>;
  }

  if (!setupComplete && !isOnOnboardingRoute) {
    const selectedVersion = getOnboardingRouteVersion(
      user?.onboardingVersion ?? null,
      isFeatureEnabled("onboarding_v2_enabled"),
    );
    try {
      const key = `dw:onboarding-route-selected:${selectedVersion}`;
      if (sessionStorage.getItem(key) !== "1") {
        sessionStorage.setItem(key, "1");
        trackEvent(EVENTS.ONBOARDING_ROUTE_SELECTED, { selectedVersion });
      }
    } catch {
      // Ignore session storage errors.
    }
    const returnAfterSetup = user && isOnboardingReturnPath(location)
      ? location + (search ? `?${search}` : "")
      : undefined;
    return <Redirect to={getOnboardingRoute(selectedVersion, returnAfterSetup)} replace />;
  }

  // Setup complete, on any onboarding page -> go to /command-center.
  // Exceptions (completed users may stay on /voice-onboarding):
  //  - ?review=1  : re-open the summary to review saved suggestions from My Life.
  //  - ?resume=1  : a skipper returns to finish setting up their Life Blueprint.
  //  - ?refresh=1 : an established user runs a full "life refresh" conversation.
  const onboardingReentryMode =
    location === "/voice-onboarding" && typeof window !== "undefined"
      ? new URLSearchParams(window.location.search)
      : null;
  const isOnboardingReentry =
    onboardingReentryMode !== null &&
    (onboardingReentryMode.get("review") === "1" ||
      onboardingReentryMode.get("resume") === "1" ||
      onboardingReentryMode.get("refresh") === "1");
  if (setupComplete && isOnOnboardingRoute && !isOnboardingReentry) {
    const returnAfterSetup = user && getOnboardingReturnPath(search);
    return <Redirect to={returnAfterSetup || "/command-center"} replace />;
  }
  
  return <>{children}</>;
}


function HomeRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <PageLoadingFallback />;

  if (isBundledIOS()) return <Redirect to="/command-center" replace />;
  if (!user?.onboardingCompleted && !isOnboardingComplete(user?.id)) {
    const selectedVersion = getOnboardingRouteVersion(
      user?.onboardingVersion ?? null,
      isFeatureEnabled("onboarding_v2_enabled"),
    );
    try {
      const key = `dw:onboarding-route-selected:${selectedVersion}`;
      if (sessionStorage.getItem(key) !== "1") {
        sessionStorage.setItem(key, "1");
        trackEvent(EVENTS.ONBOARDING_ROUTE_SELECTED, { selectedVersion });
      }
    } catch {
      // Ignore session storage errors.
    }
    return <Redirect to={getOnboardingRoute(selectedVersion)} replace />;
  }

  // Lifecycle routing: long-away users go to welcome-back screen
  if (user) {
    const state = computeLifecycleState(
      !!user.onboardingCompleted,
      user.lastActiveAt,
    );
    if (state === "long_away") {
      return <Redirect to="/welcome-back" replace />;
    }
  }

  return <Redirect to={getHomeDestination(!!user)} replace />;
}

function legacyCalendarMonthHref(search: string): string {
  const source = new URLSearchParams(search);
  const target = new URLSearchParams({ view: "month" });
  for (const key of ["date", "selected", "from"]) {
    const value = source.get(key);
    if (value) target.set(key, value);
  }
  return `/calendar?${target}`;
}

function Router() {
  const search = useSearch();
  return (
    <Switch>
      <Route path="/" component={HomeRedirect} />
      {/* /chat is the legacy URL — /talk is now the canonical chat surface
          (bottom-nav, paste-detection, contextual hooks all live there). */}
      <Route path="/chat"><Redirect to="/talk" replace /></Route>
      <Route path="/body-scan"><Redirect to="/talk?bodyScan=1" replace /></Route>
      <Route path="/talk" component={TalkItOutPage} />
      <Route path="/today"><Redirect to="/command-center" replace /></Route>
      <Route path="/login" component={LoginPage} />
      <Route path="/reset-password" component={ResetPasswordPage} />
      <Route path="/account/delete" component={AccountDeletePage} />
      <Route path="/welcome"><Redirect to="/voice-onboarding" replace /></Route>
      <Route path="/voice-onboarding" component={VoiceOnboardingPage} />
      <Route path="/welcome-back" component={WelcomeBackPage} />
      <Route path="/role-map" component={RoleMapPage} />
      <Route path="/community" component={CommunityPage} />
      <Route path="/community/b/:slug" component={CommunityPage} />
      <Route path="/community/p/:id" component={CommunityPage} />
      <Route path="/my-level" component={MyLevelPage} />
      <Route path="/group-challenges" component={GroupChallengesPage} />
      <Route path="/group-challenges/:id" component={GroupChallengesPage} />
      <Route path="/paywall" component={PaywallPage} />
      <Route path="/upgrade" component={PaywallPage} />
      <Route path="/subscription" component={SubscriptionPage} />
      <Route path="/checkout" component={CheckoutPage} />
      {/* Keep /enhanced-onboarding for back-compat; primary onboarding is now conversational */}
      <Route path="/enhanced-onboarding"><Redirect to="/voice-onboarding" replace /></Route>
      <Route path="/onboarding" component={LifeSystemOnboardingPage} />
      <Route path="/life-system/document" component={LifeSystemDocumentPage} />
      <Route path="/life-system/pillar/:id" component={LifeSystemPillarDetailPage} />
      <Route path="/life-system/project/:id" component={LifeSystemProjectDetailPage} />
      {/* The life-system overview page is now the canonical "Life Blueprint".
          Keep /life-system as a redirect so existing bookmarks, lastRoute
          values, and inbound links keep working. */}
      <Route path="/life-system"><Redirect to="/life-blueprint" replace /></Route>

      {/* /life-dashboard and /life-dimensions were duplicate life-overview
          surfaces. /life-dashboard now redirects to the canonical
          /life-blueprint page, while /life-dimensions now points at Zones. */}
      <Route path="/life-dashboard"><Redirect to="/life-blueprint" replace /></Route>
      <Route path="/life-dimensions"><Redirect to="/zones" replace /></Route>
      {/* Sub-routes stay live: they're still linked from active surfaces and
          must keep working. Only the bare /switchboard parent redirects. */}
      <Route path="/switchboard/intake" component={SwitchboardIntakePage} />
      <Route path="/switchboard"><Redirect to="/life-blueprint" replace /></Route>
      <Route path="/switch/:id" component={SwitchTrainingPage} />
      <Route path="/dimension/:id" component={DimensionOverviewPage} />
      <Route path="/body"><Redirect to="/habits" replace /></Route>
      <Route path="/home"><Redirect to="/command-center" replace /></Route>
      {/* Spec 13 primary section hub pages */}
      <Route path="/my-life" component={MyLifePage} />
      <Route path="/guidance" component={GuidancePage} />
      <Route path="/guidance/conversations" component={GuidanceConversationsPage} />
      <Route path="/tools" component={ToolsPage} />
      <Route path="/profile"><Redirect to="/profile/progress" replace /></Route>
      <Route path="/command-center" component={LakeHome} />
      <Route path="/dimensions" component={LifeSpace} />
      <Route path="/wellness/:area" component={LifeSpace} />
      <Route path="/home/tools">{new URLSearchParams(search).get("view") === "checkins" ? <HomeCommandCenter /> : <ToolsPage />}</Route>
      <Route path="/life-system-import" component={LifeSystemImportPage} />
      {/* /life-blueprint is now the Life System overview (Core / Expression /
          Creation pillars + the orbit). The previous life-blueprint-v2
          content (life-dimensions assessments) lives at the dimensions
          subroute so its functionality isn't lost. NOTE for wouter: the
          more-specific path MUST come first or it would be shadowed by
          the parent. */}
      <Route path="/life-blueprint/dimensions" component={LifeBlueprintV2Page} />
      <Route path="/life-blueprint" component={LifeSystemPage} />
      <Route path="/life-blueprint-v2"><Redirect to="/life-blueprint/dimensions" replace /></Route>
      <Route path="/insights" component={InsightsDashboard} />
      <Route path="/wellness-preferences" component={WellnessPreferencesPage} />
      <Route path="/values-rules-profile" component={ValuesRulesProfilePage} />
      <Route path="/dw-learns" component={DwLearnsPage} />
      <Route path="/tracking" component={TrackingPage} />
      <Route path="/goals" component={GoalsPage} />
      <Route path="/habits" component={HabitsPage} />
      <Route path="/accountability" component={AccountabilityPage} />
      <Route path="/accountability/settings" component={AccountabilitySettingsPage} />
      <Route path="/accountability/accept-invite/:token" component={AcceptInvitePage} />
      <Route path="/plan"><Redirect to="/my-plan" replace /></Route>
      <Route path="/profile/progress" component={MyProgressPage} />
      <Route path="/admin/analytics" component={AdminAnalyticsPage} />
      <Route path="/mood-tracker" component={MoodTrackerPage} />
      <Route path="/voice" component={VoiceModePage} />
      <Route path="/day/start" component={DayStartPage} />

      {/* Calendar routes — specific paths before the catch-all */}
      {isRouteEnabled("/calendar") && <Route path="/calendar/manage" component={CalendarPlansPage} />}
      {isRouteEnabled("/calendar/schedule") && <Route path="/calendar/schedule" component={CalendarSchedulePage} />}

      {isRouteEnabled("/calendar") && <Route path="/calendar/month"><Redirect to={legacyCalendarMonthHref(search)} replace /></Route>}
      {isRouteEnabled("/calendar") && <Route path="/calendar" component={CalendarMonthPage} />}
      {isRouteEnabled("/daily-schedule") && <Route path="/daily-schedule" component={DailySchedulePage} />}
      {isRouteEnabled("/week-schedule") && <Route path="/week-schedule" component={WeekSchedulePage} />}
      {isRouteEnabled("/workout") && <Route path="/workout" component={WorkoutPage} />}
      <Route path="/my-plan" component={MyPlanPage} />
      <Route path="/workout/analytics" component={WorkoutAnalyticsPage} />
      <Route path="/health-data" component={HealthDataPage} />
      <Route path="/wearable-manager" component={WearableManagerPage} />
      {isRouteEnabled("/recovery") && <Route path="/recovery" component={RecoveryPage} />}
      {isRouteEnabled("/spiritual") && <Route path="/spiritual" component={SpiritualPage} />}
      {isRouteEnabled("/cosmic-insights") && <Route path="/cosmic-insights" component={AstrologyPage} />}
      <Route path="/astrology"><Redirect to="/cosmic-insights" replace /></Route>
      <Route path="/cosmic" component={CosmicHubPage} />
      <Route path="/feed" component={FeedPage} />
      <Route path="/browse"><Redirect to="/feed" replace /></Route>
      {isRouteEnabled("/energy-transmutation") && <Route path="/energy-transmutation" component={EnergyTransmutationPage} />}
      {isRouteEnabled("/library") && <Route path="/library" component={LibraryPage} />}
      {/* The House — Zones architecture */}
      <Route path="/zones/:zoneId" component={ZoneDetailPage} />
      <Route path="/zones" component={ZonesPage} />
      {isRouteEnabled("/relationships") && <Route path="/relationships" component={RelationshipsPage} />}
      
      {isRouteEnabled("/challenges") && <Route path="/challenges" component={ChallengesPage} />}
      {/* Routine sub-routes must come before /routines so wouter matches them first */}
      {isRouteEnabled("/routines") && <Route path="/routines/templates/:templateId" component={RoutineTemplateDetailPage} />}
      {isRouteEnabled("/routines") && <Route path="/routines/:id" component={RoutineDetailPage} />}
      {isRouteEnabled("/routines") && <Route path="/routines" component={RoutinesPage} />}
      {isRouteEnabled("/meal-prep") && <Route path="/meal-prep" component={MealPrepPage} />}
      {isRouteEnabled("/shopping-list") && <Route path="/shopping-list" component={ShoppingListPage} />}
      {isRouteEnabled("/cook-session") && <Route path="/cook-session" component={CookSessionPage} />}
      {isRouteEnabled("/finances") && <Route path="/finances" component={FinancesPage} />}
      {isRouteEnabled("/feedback") && <Route path="/feedback" component={FeedbackPage} />}
      {isRouteEnabled("/weekly-checkin") && <Route path="/weekly-checkin" component={WeeklyCheckinPage} />}
      {isRouteEnabled("/journal") && <Route path="/journal" component={JournalPage} />}
      {isRouteEnabled("/action-center") && <Route path="/action-center" component={ActionCenterPage} />}
      {isRouteEnabled("/settings") && <Route path="/settings" component={SettingsPage} />}
      {/* /support/report — single declaration further below; the gated alias was duplicate. */}
      {isRouteEnabled("/app-tour") && <Route path="/app-tour" component={AppTourPage} />}
      <Route path="/tours-hub" component={ToursHubPage} />
      
      {isRouteEnabled("/plans") && <Route path="/plans" component={PlansPage} />}
      {isRouteEnabled("/plans") && <Route path="/plans/:planId" component={PlanDetailPage} />}
      <Route path="/projects" component={ProjectsPage} />
      <Route path="/plan-builder"><Redirect to="/plans" replace /></Route>
      {isRouteEnabled("/elevation-plan") && <Route path="/elevation-plan" component={ElevationPlanPage} />}
      <Route path="/plan-history"><Redirect to="/elevation-plan?tab=history" replace /></Route>
      {isRouteEnabled("/weekly-review") && <Route path="/weekly-review" component={WeeklyReviewPage} />}
      <Route path="/schedule-review/:draftId" component={ScheduleReviewPage} />
      {isRouteEnabled("/tasks") && <Route path="/tasks" component={TasksPage} />}
      {isRouteEnabled("/import") && <Route path="/import" component={ImportPage} />}
      <Route path="/imports/new" component={ImportsNewPage} />
      <Route path="/imports" component={ImportsPage} />
      <Route path="/export/:planId" component={ExportPage} />
      
      {/* Bare /systems is a dormant duplicate of the life-overview hub → redirect
          to the canonical Life Blueprint. The /systems/* detail pages stay live. */}
      <Route path="/systems"><Redirect to="/life-blueprint" replace /></Route>
      {isRouteEnabled("/systems/training") && <Route path="/systems/training" component={TrainingSystemPage} />}
      {isRouteEnabled("/systems/wake-up") && <Route path="/systems/wake-up" component={WakeUpSystemPage} />}
      {isRouteEnabled("/systems/wind-down") && <Route path="/systems/wind-down" component={WindDownSystemPage} />}
      {isRouteEnabled("/blueprint") && <Route path="/blueprint" component={BlueprintPage} />}
      {isRouteEnabled("/expand-my-week") && <Route path="/expand-my-week" component={ExpandMyWeekPage} />}
      
      <Route path="/dev/routes" component={DevRoutesPage} />
      {/* Page enforces the feature flag itself, so old bookmarks get an honest unavailable screen. */}
      <Route path="/shared-attention" component={SharedAttentionPage} />
      <Route path="/privacy-terms" component={PrivacyTermsPage} />
      <Route path="/support/report" component={SupportReportPage} />
      <Route path="/404" component={NotFound404Page} />
      
      <Route component={NotFound404Page} />
    </Switch>
  );
}

/** Minimal full-screen loading indicator shown while a lazy page chunk is downloading. */
function PageLoadingFallback() {
  return (
    <div
      className="flex items-center justify-center min-h-screen"
      aria-label="Loading page"
      aria-live="polite"
      role="status"
    >
      <span className="sr-only">Loading…</span>
      <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" aria-hidden="true" />
    </div>
  );
}

/** Non-intrusive banner shown at the top of the app shell when Demo Mode is active. */
function DemoModeBanner({ onExit }: { onExit: () => void }) {
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="demo-mode-banner"
      className="flex items-center justify-between gap-2 px-4 py-1.5 bg-primary/10 border-b border-primary/20 text-xs font-medium text-primary"
    >
      <span>🧪 Demo Mode — sample data only, no account required</span>
      <button
        onClick={onExit}
        className="shrink-0 underline hover:no-underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
        aria-label="Exit Demo Mode"
        data-testid="button-exit-demo"
      >
        Exit Demo
      </button>
    </div>
  );
}

function subscribeToConnection(listener: () => void) {
  return onlineManager.subscribe(listener);
}

function getConnectionState() {
  return onlineManager.isOnline();
}

// Consent to guest storage lasts only for this launch. Mount the main shell
// after the choice so account prompts, reminders and tabs cannot sit behind it.
function DeviceEntry() {
  const [location, navigate] = useLocation();
  const [deviceVisit, setDeviceVisit] = useState(false);
  const needsAccount = ["/login", "/reset-password", "/support/report","/account/delete"].includes(location) ||
    location.startsWith("/accountability/accept-invite/");
  if (location !== "/privacy-terms" && (!deviceVisit || needsAccount)) {
    return (
      <main className="app-shell dw-immersive dw-planning dw-entry dw-device-start"
               data-daypart={homeDaypart(new Date())} aria-labelledby="dw-device-title">
        <header className="dw-entry-sky">
          <Brand />
          <h1 id="dw-device-title">{deviceVisit ? "Account tools are unavailable" : "On this device"}</h1>
        </header>
        <div className="dw-entry-form">
          <p>You can plan your day, keep a journal and follow a workout here.</p>
          <p>This copy has no connection to DW’s account service. Sign-in, syncing, live AI and voice calls are unavailable.</p>
          <p>Guest entries stay on this device. Anyone using this copy of DW can open them.</p>
          <button type="button" data-testid="open-device-guest" className="dw-primary"
                  onClick={() => {
                    setDeviceVisit(true);
                    if (location === "/" || needsAccount) {
                      navigate("/command-center", { replace: true });
                    }
                  }}>{deviceVisit ? "Return to DW" : "Continue as guest"}</button>
        </div>
      </main>
    );
  }

  return <AppContent />;
}

function AppContent() {
  const [location, setLocation] = useLocation();
  const calendarShell = isCalendarEntryPath(location);
  const currentSearch = useSearch();
  const checkins = location === "/home/tools" && new URLSearchParams(currentSearch).get("view") === "checkins";
  const home = location === "/command-center" || checkins;
  const entry = ["/login", "/reset-password", "/voice-onboarding", "/onboarding"].includes(location);
  const conversation = location === "/talk";
  const space = location === "/dimensions" || location.startsWith("/wellness/");
  const planning = !checkins && isPlanningPage(location);
  const daypart = homeDaypart(useHomeClock());
  const immersive = entry || space || home || conversation || planning;
  const lakeReview = immersive || location === "/feed" || location === "/meal-prep";
  const [demoActive, setDemoActive] = useState(() => isDemoMode());
  const isOnline = useSyncExternalStore(subscribeToConnection, getConnectionState, () => true);
  const waitingForConnection = useIsMutating({ predicate: (mutation) => mutation.state.isPaused }) > 0;
  const isSetupPage = isSetupSurface(location);
  const { isOpen, completeTour, skipTour, startTourIfPending } = useInteractiveTour();
  const { user, isLoading: authLoading, hasKnownSession, sessionUnavailable } = useAuth();
  const guestCalendar = !user && (calendarShell || location === "/calendar/month");
  const mainExperience = !authLoading && !isSetupPage && !guestCalendar &&
    (!!user?.onboardingCompleted || isOnboardingComplete(user?.id));
  const support=useSupportExperience(user?.id,mainExperience);
  const allowPrompts = isOnline && !sessionUnavailable && (!user || (support.verified && !support.quiet));
  const {state:tutorialState,cancelAutomatic}=useTutorial();
  useEffect(()=>{
    if ((!mainExperience||!allowPrompts)&&tutorialState.isActive&&!tutorialState.explicit) cancelAutomatic();
  },[mainExperience,allowPrompts,tutorialState.isActive,tutorialState.explicit,cancelAutomatic]);
  const showBottomNav = mainExperience && !immersive;
  const [identityPromptOwner, setIdentityPromptOwner] = useState<string | null>(null);
  const identitySurface = location === "/community" || location.startsWith("/community/");
  const canPromptIdentity = !!user && mainExperience && allowPrompts && !demoActive && identitySurface && !user.username;

  // Initialize deep link service and connect it to wouter navigation
  useEffect(() => {
    deepLinkService.setNavigator(setLocation);
    deepLinkService.initialize();
  }, [setLocation]);

  // Hydrate the i18n language override from the server-persisted user
  // preference on auth load, so a user who picked a language on another
  // device sees the right strings on first paint instead of an
  // English-then-flash. No-op when the server has nothing stored or the
  // local override already matches.
  useEffect(() => {
    if (!user) return;
    hydrateLanguageFromServer(user.language);
  }, [user]);

  // Trigger DW daily affirmation once per session
  useEffect(() => {
    if (!user || !mainExperience || !allowPrompts) return;
    const key = "dw_daily_affirmation_" + user.id + "_" + new Date().toISOString().split("T")[0];
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    apiRequest("POST", "/api/notifications/dw-daily").catch(() => {});
  }, [user, mainExperience, allowPrompts]);

  // Start the accountability reminder scheduler for signed-in users.
  // Plans pre-task and post-task local notifications for today's tasks and
  // calendar events, respecting the user's quiet hours and preferences.
  useEffect(() => {
    if (!user || !mainExperience) return;
    let cancelled = false;
    let stop: (() => void) | undefined;
    void import("@/lib/accountability-scheduler").then((m) => {
      if (cancelled) return;
      stop = m.startAccountabilityScheduler();
    });
    return () => {
      cancelled = true;
      if (stop) stop();
    };
  }, [user, mainExperience]);

  // A public identity is only relevant to community participation, not private
  // discovery. Dismiss on navigation, account change or quiet mode.
  useEffect(() => {
    setIdentityPromptOwner(null);
    if (!canPromptIdentity || !user) return;
    const owner = user.id;
    const shownKey = "dw_username_prompt_shown:" + owner;
    try { if (sessionStorage.getItem(shownKey)) return; } catch { /* optional storage */ }
    const timer = setTimeout(() => {
      try { sessionStorage.setItem(shownKey, "1"); } catch { /* optional storage */ }
      setIdentityPromptOwner(owner);
    }, 800);
    return () => clearTimeout(timer);
  }, [user?.id, canPromptIdentity]);

  // Keep demoActive in sync on every navigation. The banner needs to appear when demo
  // is activated from the Login page or Settings (same-document localStorage writes),
  // and disappear when demo is exited. A per-navigation read is the lightest approach
  // because storage events only fire for cross-document writes (other tabs/iframes).
  useEffect(() => {
    setDemoActive(isDemoMode());
  }, [location]);

  // Start interactive tour only when the user first arrives at home after onboarding
  useEffect(() => {
    if (location === "/command-center" && mainExperience && allowPrompts) {
      startTourIfPending();
    }
  }, [location, mainExperience, allowPrompts]);

  const handleExitDemo = () => {
    exitDemoMode();
    setDemoActive(false);
    setLocation("/login");
  };

  return (
    <div data-daypart={immersive ? daypart : undefined} className={`app-shell${calendarShell || home || conversation || space ? " app-shell-bounded" : ""}${showBottomNav ? " app-shell-with-nav" : ""}${lakeReview ? " app-shell-lake-review" : ""}${immersive ? " dw-immersive" : ""}${planning || entry ? " dw-planning" : ""}${entry ? " dw-entry" : ""}`}>
      <a href="#main-content" className="skip-to-main">Skip to main content</a>
      {demoActive && <DemoModeBanner onExit={handleExitDemo} />}
      {!isOnline && (
        <p role="status" className="border-b bg-muted px-4 py-2 text-center text-sm text-muted-foreground" data-testid="connection-status">
          {waitingForConnection
            ? "You’re offline. A request is waiting for your connection."
            : "You’re offline. Some pages and actions may be unavailable until you reconnect."}
        </p>
      )}
      {isOnline && sessionUnavailable && hasKnownSession && !demoActive && (
        <p role="status" className="border-b bg-muted px-4 py-2 text-center text-sm text-muted-foreground">
          DW couldn’t check your session. Try again if your next action fails.
        </p>
      )}
      <Toaster />
      {mainExperience&&(allowPrompts||tutorialState.explicit)&&<TutorialOverlay />}
      {mainExperience && user && !demoActive && <TogetherHost key={"together:"+user.id} owner={user.id}/>}
      {mainExperience && (!user||support.verified) && <ReminderBanner quiet={support.quiet} keepCustom={support.interaction.quiet.keepCustomReminders}/>}
      {home && mainExperience && allowPrompts && user && !demoActive && <AccountabilityCheckIn key={"checkin:"+user.id} />}
      {canPromptIdentity && user && identityPromptOwner===user.id && (
        <UsernameSetupModal key={"identity:"+user.id} open onClose={()=>setIdentityPromptOwner(null)} />
      )}
      <Suspense fallback={null}>
        <InteractiveTour
          open={isOpen}
          onComplete={completeTour}
          onSkip={skipTour}
        />
      </Suspense>
      <main id="main-content" tabIndex={-1} className="app-content" style={showBottomNav ? { paddingBottom: 'var(--bottom-nav-total-height, 88px)' } : undefined}>
        <FirstRunGuard>
          {home && mainExperience && user && !demoActive && <SyncTray key={user.id} />}
          <PageErrorBoundary>
            <Suspense fallback={<PageLoadingFallback />}>
              <Router key={user?.id ?? "guest"} />
            </Suspense>
          </PageErrorBoundary>
        </FirstRunGuard>
      </main>
      {planning && mainExperience && (calendarShell || ["/day/start","/my-life","/my-plan","/weekly-review"].includes(location)) && <Ask key={location} context={calendarShell ? "my calendar" : location === "/day/start" ? "today" : location === "/weekly-review" ? "my week" : "my plan"} />}
      {showBottomNav && <BottomNav />}
    </div>
  );
}

function App() {
  const { showSplash, handleSplashComplete } = useSplashScreen();
  const [termsAccepted, setTermsAccepted] = useState(hasAcceptedTerms);

  useEffect(() => {
    trackNewDayOpen();
  }, []);

  const needsTerms = !showSplash && !termsAccepted;
  const showApp = !showSplash && termsAccepted;

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <InteractiveTourProvider>
            <TutorialProvider>
              {showSplash && <SplashScreen onComplete={handleSplashComplete} />}
              {needsTerms && (
                <div className="app-shell dw-immersive dw-planning dw-entry" data-daypart={homeDaypart(new Date())}><FirstTimeAgreement onAccept={() => setTermsAccepted(true)} /></div>
              )}
              {showApp && (isBundledIOS() ? <DeviceEntry /> : <AppContent />)}
            </TutorialProvider>
          </InteractiveTourProvider>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
