import { createContext, useContext, useState, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { getTutorialForPage, NAVIGATION_TUTORIAL, type PageTutorial, type TutorialStep } from "@/config/tutorials";
import { useLocation } from "wouter";
import { isE2ETestMode } from "@/lib/e2e-mode";

const STORAGE_KEY = "dw_seen_tutorials";
const NAV_TUTORIAL_KEY = "dw_seen_nav_tutorial";

interface TutorialState {
  isActive: boolean;
  currentPageId: string | null;
  currentStepIndex: number;
  tutorial: PageTutorial | null;
  isNavigationTutorial: boolean;
  explicit: boolean;
  navigationSteps: TutorialStep[];
}

interface TutorialContextValue {
  state: TutorialState;
  startTutorial: (pageId: string, force?: boolean) => void;
  startNavigationTutorial: (force?: boolean, skipOpenMenuStep?: boolean) => void;
  nextStep: () => void;
  prevStep: () => void;
  skipTutorial: () => void;
  cancelAutomatic: () => void;
  completeTutorial: () => void;
  resetAllTutorials: () => void;
  hasSeenTutorial: (pageId: string) => boolean;
  hasSeenNavigationTutorial: () => boolean;
  currentStep: TutorialStep | null;
  requiresMenuOpen: boolean;
}

const TutorialContext = createContext<TutorialContextValue | null>(null);

function getSeenTutorials(): string[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function markTutorialSeen(pageId: string): void {
  const seen = getSeenTutorials();
  if (!seen.includes(pageId)) {
    seen.push(pageId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seen));
  }
}

function clearSeenTutorials(): void {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(NAV_TUTORIAL_KEY);
}

function hasSeenNavTutorial(): boolean {
  return localStorage.getItem(NAV_TUTORIAL_KEY) === "true";
}

function markNavTutorialSeen(): void {
  localStorage.setItem(NAV_TUTORIAL_KEY, "true");
}

export function TutorialProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<TutorialState>({
    isActive: false,
    currentPageId: null,
    currentStepIndex: 0,
    tutorial: null,
    isNavigationTutorial: false,
    explicit: false,
    navigationSteps: []
  });

  const [location] = useLocation();
  const previousLocation = useRef(location);
  // Contextual tours must not follow the user into another page. Navigation
  // tours are deliberately cross-surface; a cancelled page tour is not marked
  // complete, so it remains replayable.
  useLayoutEffect(() => {
    if (previousLocation.current === location) return;
    previousLocation.current = location;
    setState(prev => prev.isActive && !prev.isNavigationTutorial ? {
      isActive: false, currentPageId: null, currentStepIndex: 0,
      tutorial: null, isNavigationTutorial: false, explicit: false, navigationSteps: [],
    } : prev);
  }, [location]);

  const hasSeenTutorial = useCallback((pageId: string): boolean => {
    return getSeenTutorials().includes(pageId);
  }, []);

  const startTutorial = useCallback((pageId: string, force = false) => {
    // Suppress first-run tutorials during automated testing. The `force`
    // path stays open so a real user who taps "show me again" still works.
    if (!force && isE2ETestMode()) {
      return;
    }
    if (!force && hasSeenTutorial(pageId)) {
      return;
    }

    const tutorial = getTutorialForPage(pageId);
    if (!tutorial || tutorial.steps.length === 0) {
      return;
    }

    setState({
      isActive: true,
      currentPageId: pageId,
      currentStepIndex: 0,
      tutorial,
      isNavigationTutorial: false,
      explicit: force,
      navigationSteps: []
    });
  }, [hasSeenTutorial]);

  const startNavigationTutorial = useCallback((force = false, skipOpenMenuStep = false) => {
    if (!force && isE2ETestMode()) {
      return;
    }
    if (!force && hasSeenNavTutorial()) {
      return;
    }

    setState({
      isActive: true,
      currentPageId: "navigation",
      currentStepIndex: skipOpenMenuStep ? 1 : 0,
      tutorial: null,
      isNavigationTutorial: true,
      explicit: force,
      navigationSteps: NAVIGATION_TUTORIAL
    });
  }, []);

  const hasSeenNavigationTutorial = useCallback((): boolean => {
    return hasSeenNavTutorial();
  }, []);

  const completeTutorial = useCallback(() => {
    if (state.isNavigationTutorial) {
      markNavTutorialSeen();
    } else if (state.currentPageId) {
      markTutorialSeen(state.currentPageId);
    }
    setState({
      isActive: false,
      currentPageId: null,
      currentStepIndex: 0,
      tutorial: null,
      isNavigationTutorial: false,
      explicit: false,
      navigationSteps: []
    });
  }, [state.currentPageId, state.isNavigationTutorial]);

  const cancelAutomatic = useCallback(() => {
    setState(prev=>prev.isActive&&!prev.explicit?{
      isActive:false,currentPageId:null,currentStepIndex:0,tutorial:null,
      isNavigationTutorial:false,explicit:false,navigationSteps:[],
    }:prev);
  }, []);
  const skipTutorial = useCallback(() => {
    completeTutorial();
  }, [completeTutorial]);

  const nextStep = useCallback(() => {
    const steps = state.isNavigationTutorial ? state.navigationSteps : state.tutorial?.steps;
    if (!steps || steps.length === 0) return;

    if (state.currentStepIndex >= steps.length - 1) {
      completeTutorial();
    } else {
      setState(prev => ({
        ...prev,
        currentStepIndex: prev.currentStepIndex + 1
      }));
    }
  }, [state.tutorial, state.isNavigationTutorial, state.navigationSteps, state.currentStepIndex, completeTutorial]);

  const prevStep = useCallback(() => {
    if (state.currentStepIndex > 0) {
      setState(prev => ({
        ...prev,
        currentStepIndex: prev.currentStepIndex - 1
      }));
    }
  }, [state.currentStepIndex]);

  const resetAllTutorials = useCallback(() => {
    clearSeenTutorials();
  }, []);

  const currentStep = state.isNavigationTutorial
    ? state.navigationSteps[state.currentStepIndex] || null
    : state.tutorial?.steps[state.currentStepIndex] || null;
  
  const requiresMenuOpen = currentStep?.requiresMenuOpen || false;

  return (
    <TutorialContext.Provider
      value={{
        state,
        startTutorial,
        startNavigationTutorial,
        nextStep,
        prevStep,
        skipTutorial,
        cancelAutomatic,
        completeTutorial,
        resetAllTutorials,
        hasSeenTutorial,
        hasSeenNavigationTutorial,
        currentStep,
        requiresMenuOpen
      }}
    >
      {children}
    </TutorialContext.Provider>
  );
}

export function useTutorial() {
  const context = useContext(TutorialContext);
  if (!context) {
    throw new Error("useTutorial must be used within a TutorialProvider");
  }
  return context;
}

export function useTutorialStart(pageId: string, delay = 500, enabled = true) {
  const { startTutorial, hasSeenTutorial } = useTutorial();

  useEffect(() => {
    // Skip the timer entirely in automated test runs so the test runner
    // never has to race a delayed coach-mark popping in.
    if (!enabled || isE2ETestMode()) return;
    if (hasSeenTutorial(pageId)) return;

    const timer = setTimeout(() => {
      startTutorial(pageId);
    }, delay);

    return () => clearTimeout(timer);
  }, [pageId, startTutorial, hasSeenTutorial, delay, enabled]);
}
