import { describe, it, expect, beforeEach } from "vitest";
import {
  getOnboardingRoute,
  getHomeDestination,
  getOnboardingRouteVersion,
  isOnboardingComplete,
  markOnboardingComplete,
  lastRouteStorageKey,
  ownerStorageKey,
  isSetupSurface,
  getAuthReturnPath,
  getOnboardingReturnPath,
} from "../lib/onboarding";

describe("onboarding completion helpers", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("reports onboarding as incomplete by default", () => {
    expect(isOnboardingComplete()).toBe(false);
  });

  it("markOnboardingComplete persists the completion flag", () => {
    markOnboardingComplete();
    expect(localStorage.getItem("dw_onboarding_completed")).toBe("1");
  });

  it("makes isOnboardingComplete return true after marking complete", () => {
    markOnboardingComplete();
    expect(isOnboardingComplete()).toBe(true);
  });

  it("recognizes a completed guest profile setup", () => {
    localStorage.setItem(
      "dw_guest_data",
      JSON.stringify({ profileSetup: { completedAt: Date.now() } }),
    );
    expect(isOnboardingComplete()).toBe(true);
  });

  it("isolates completion and saved routes between authenticated owners and guests", () => {
    markOnboardingComplete();
    localStorage.setItem("dw_guest_data", JSON.stringify({ profileSetup: { completedAt: 1 } }));
    expect(isOnboardingComplete("owner-a")).toBe(false);
    markOnboardingComplete("owner-a");
    expect(isOnboardingComplete("owner-a")).toBe(true);
    expect(isOnboardingComplete("owner-b")).toBe(false);
    expect(lastRouteStorageKey("owner-a")).not.toBe(lastRouteStorageKey("owner-b"));
    expect(lastRouteStorageKey("owner-a")).not.toBe(lastRouteStorageKey());
    expect(ownerStorageKey("dismiss", "owner-a")).not.toBe(ownerStorageKey("dismiss", "owner-b"));
  });

  it("recognizes setup pages and does not match unrelated routes", () => {
    expect(isSetupSurface("/voice-onboarding?v=2")).toBe(true);
    expect(isSetupSurface("/account/delete")).toBe(true);
    expect(isSetupSurface("/accountability/accept-invite/example-token")).toBe(true);
    expect(isSetupSurface("/command-center")).toBe(false);
    expect(isSetupSurface("/login-history")).toBe(false);
  });

  it("starts each signed-in root launch on Home even after visiting an activity", () => {
    localStorage.setItem(lastRouteStorageKey("owner-a"), "/workout");
    expect(getHomeDestination(true)).toBe("/command-center");
    expect(getHomeDestination(false)).toBe("/talk");
  });

  it("routes new users to onboarding v2 entry when flag is enabled", () => {
    const version = getOnboardingRouteVersion(null, true);
    expect(version).toBe("v2");
    expect(getOnboardingRoute(version)).toBe("/voice-onboarding?v=2");
  });

  it("preserves existing onboarding route when v2 flag is disabled", () => {
    const version = getOnboardingRouteVersion(null, false);
    expect(version).toBe("v1");
    expect(getOnboardingRoute(version)).toBe("/voice-onboarding");
  });
});

describe("authentication return paths", () => {
  it("preserves an invite through sign-in and accepts older invite links", () => {
    const invite = "/accountability/accept-invite/example-token";
    expect(getAuthReturnPath(new URLSearchParams({ returnTo: invite }).toString())).toBe(invite);
    expect(getAuthReturnPath(new URLSearchParams({ redirect: invite }).toString())).toBe(invite);
    expect(getAuthReturnPath("returnTo=%2Fmy-life%3Fview%3Dreview")).toBe("/my-life?view=review");
  });

  it("rejects off-site destinations and unrelated legacy redirects", () => {
    for (const returnTo of ["https://outside.example/", "//outside.example/", "/\\outside.example"]) {
      expect(getAuthReturnPath(new URLSearchParams({ returnTo }).toString())).toBeNull();
    }
    expect(getAuthReturnPath("redirect=%2Fmy-life")).toBeNull();
  });

  it("preserves a Calendar date and view through either version of onboarding", () => {
    const calendar = "/calendar?date=2027-01-03&view=week";
    const loginSearch = new URLSearchParams({ returnTo: calendar }).toString();
    const destination = getAuthReturnPath(loginSearch);
    expect(destination).toBe(calendar);
    for (const version of ["v1", "v2"] as const) {
      const route = getOnboardingRoute(version, destination ?? undefined);
      const { searchParams, search } = new URL(route, "https://dwai.example");
      expect(searchParams.get("v")).toBe(version === "v2" ? "2" : null);
      expect(getOnboardingReturnPath(search)).toBe(calendar);
    }
  });

  it("limits onboarding returns to approved destinations", () => {
    for (const destination of ["/login", "/calendar-extra", "/calendar/schedule", "https://outside.example/calendar"]) {
      expect(getOnboardingReturnPath(new URLSearchParams({ returnTo: destination }).toString())).toBeNull();
    }
    for (const destination of ["/calendar/manage", "/my-life?view=areas", "/feed?view=saved", "/talk?bodyScan=1"]) {
      expect(getOnboardingReturnPath(new URLSearchParams({ returnTo: destination }).toString())).toBe(destination);
    }
  });
});
