import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { TutorialProvider, useTutorial } from "@/contexts/tutorial-context";
import { CalendarViewNav } from "@/components/calendar-view-nav";
import { useSplashScreen } from "@/components/splash-screen";

afterEach(() => sessionStorage.clear());

describe("Owner review navigation and startup", () => {
  it("dismisses page tours when leaving the page without marking them complete", () => {
    const { hook, navigate } = memoryLocation({ path: "/routines" });
    const wrapper = ({children}: {children: React.ReactNode}) => <Router hook={hook}><TutorialProvider>{children}</TutorialProvider></Router>;
    const { result } = renderHook(useTutorial, { wrapper });
    act(() => result.current.startTutorial("routines", true));
    expect(result.current.state.isActive).toBe(true);
    act(() => navigate("/finances"));
    expect(result.current.state.isActive).toBe(false);
    expect(result.current.hasSeenTutorial("routines")).toBe(false);
    act(() => result.current.startNavigationTutorial(true));
    act(() => navigate("/calendar"));
    expect(result.current.state.isNavigationTutorial).toBe(true);
    expect(result.current.state.isActive).toBe(true);
    act(() => result.current.cancelAutomatic());
    expect(result.current.state.isActive).toBe(true); // explicit replay is allowed
    act(() => result.current.startTutorial("routines", false));
    act(() => result.current.cancelAutomatic());
    expect(result.current.state.isActive).toBe(false);
  });
  it("changes Calendar views without adding back steps or opening My Plan", () => {
    const { hook, history, navigate } = memoryLocation({ path: "/command-center", record: true });
    navigate("/calendar");
    render(<Router hook={hook}><CalendarViewNav active="agenda"/></Router>);
    expect(screen.getByRole("tab", { name: "Agenda" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByRole("tab")).toHaveLength(5);
    for (const view of ["Day", "Week", "Month", "Events", "Agenda"]) {
      fireEvent.click(screen.getByRole("tab", { name: view }));
      expect(history?.at(-1)).toMatch(new RegExp("^/calendar[?]view=" + view.toLowerCase() + "&date="));
    }
    expect(history).toHaveLength(2);
    expect(history?.[0]).toBe("/command-center");
  });
  it("does not force a splash on refresh after the first completed animation", () => {
    sessionStorage.clear();
    const first = renderHook(useSplashScreen);
    expect(first.result.current.showSplash).toBe(true);
    act(first.result.current.handleSplashComplete);
    first.unmount();
    const reopened = renderHook(useSplashScreen);
    expect(reopened.result.current.showSplash).toBe(false);
  });
});
