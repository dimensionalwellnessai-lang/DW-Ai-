/**
 * Shared onboarding helpers and route constants.
 *
 * Centralising these prevents the multiple copies in App.tsx and
 * dw-avatar-overlay.tsx from drifting out of sync.
 */

// ---------------------------------------------------------------------------
// Onboarding completion detection
// ---------------------------------------------------------------------------

function isProfileSetupComplete(): boolean {
  try {
    const data = localStorage.getItem("dw_guest_data");
    if (data) {
      const parsed = JSON.parse(data);
      return !!parsed.profileSetup?.completedAt;
    }
  } catch {}
  return false;
}

/**
 * Returns true when the user has completed onboarding (either the full wizard
 * or the guest quick-setup flow).  This is the single source of truth used by
 * routing guards and the avatar overlay.
 */
export const ownerStorageKey = (key: string, ownerId?: string | null) => ownerId ? `${key}:${ownerId}` : key;
export const onboardingStorageKey = (ownerId?: string | null) =>
  ownerId ? `dw_onboarding_completed:${ownerId}` : "dw_onboarding_completed";
export const lastRouteStorageKey = (ownerId?: string | null) =>
  ownerId ? `dw:lastRoute:${ownerId}` : "dw:lastRoute";

export function isOnboardingComplete(ownerId?: string | null): boolean {
  try {
    if (localStorage.getItem(onboardingStorageKey(ownerId)) === "1") return true;
  } catch {}
  // A guest's quick setup is not evidence of another account's setup.
  return !ownerId && isProfileSetupComplete();
}

/**
 * Marks onboarding as complete so routing guards (FirstRunGuard / HomeRedirect)
 * stop redirecting back to the onboarding flow. Call this from every exit path
 * of an onboarding screen (skip, finish, accept/defer suggestions) before
 * navigating into the app, otherwise the user is bounced straight back.
 */
export function markOnboardingComplete(ownerId?: string | null): void {
  try {
    localStorage.setItem(onboardingStorageKey(ownerId), "1");
  } catch {
    // Ignore storage errors to avoid blocking navigation
  }
}

/** Root startup opens Home so owners can choose whether to resume saved work. */
export function getHomeDestination(signedIn: boolean): string {
  return signedIn ? "/command-center" : "/talk";
}

export type OnboardingRouteVersion = "v1" | "v2";

export function getOnboardingRouteVersion(
  onboardingVersion: string | null | undefined,
  onboardingV2Enabled: boolean,
): OnboardingRouteVersion {
  if (!onboardingVersion && onboardingV2Enabled) return "v2";
  return "v1";
}

export function getOnboardingRoute(version: OnboardingRouteVersion, returnTo?: string): string {
  // Keep the canonical onboarding surface unchanged for back-compat.
  // v2 entry is represented via query param until content diverges.
  const search = new URLSearchParams();
  if (version === "v2") search.set("v", "2");
  if (returnTo) search.set("returnTo", returnTo);
  const query = search.toString();
  return query ? `/voice-onboarding?${query}` : "/voice-onboarding";
}

export function isCalendarEntryPath(path: string): boolean {
  return path === "/calendar" || path === "/calendar/manage";
}

// ---------------------------------------------------------------------------
// Auth / onboarding route prefixes
// ---------------------------------------------------------------------------

/**
 * Path prefixes for auth and onboarding flows.
 *
 * These are shared across:
 * - `App.tsx` – main navigation and prompt visibility
 * - `dw-avatar-overlay.tsx` – pages where the avatar must not appear
 *
 * Keeping a single list prevents the lists from drifting independently.
 */
export const AUTH_ONBOARDING_PAGES: readonly string[] = [
  "/welcome",
  "/login",
  "/reset-password",
  "/accountability/accept-invite",
  "/onboarding",
  "/voice-onboarding",
  "/enhanced-onboarding",
  "/welcome-back",
  "/app-tour",
  "/account/delete",
  "/subscription",
  "/paywall",
  "/upgrade",
  "/404",
];

export function isSetupSurface(location: string): boolean {
  return AUTH_ONBOARDING_PAGES.some(path => location === path || location.startsWith(path + "/") || location.startsWith(path + "?"));
}


export function getAuthReturnPath(search: string): string | null {
  const params = new URLSearchParams(search);
  const legacyInvite = params.get("redirect");
  const path = params.get("returnTo") ??
    (legacyInvite?.startsWith("/accountability/accept-invite/") ? legacyInvite : null);

  if (!path?.startsWith("/") || path.startsWith("//")) return null;

  const base = "https://dwai.example";
  try {
    const url = new URL(path, base);
    return url.origin === base ? url.pathname + url.search + url.hash : null;
  } catch {
    return null;
  }
}

export function isOnboardingReturnPath(path: string): boolean {
  return isCalendarEntryPath(path) ||
    /^\/wellness\/(physical|food|workouts|practice|machine|history|diet|nutrition|kitchen|recipe|ingredient|compare|groceries)$/.test(path) ||
    ["/my-plan","/journal","/tasks","/workout","/workout/analytics","/recovery","/meal-prep","/shopping-list","/routines","/settings","/tools","/home/tools","/my-life", "/weekly-review", "/feed", "/talk", "/life-system/document"].includes(path) ||
    /^\/plans\/[^/]+$/.test(path);
}

/** Preserve explicit paths into the primary experience across account setup. */
export function getOnboardingReturnPath(search: string): string | null {
  const returnTo = getAuthReturnPath(search);
  return returnTo && isOnboardingReturnPath(returnTo.split(/[?#]/, 1)[0]) ? returnTo : null;
}
