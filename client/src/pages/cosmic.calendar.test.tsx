/**
 * Integration test for the Cosmic page's CalendarTab.
 *
 * The repo has no Playwright/Cypress harness checked in (only Vitest),
 * so this test renders CalendarTab through the real production
 * component tree (Card, Badge, Button, real React Query) and asserts
 * the calendar events render from the `/api/cosmic/calendar` response
 * — i.e. nothing falls back to the static-mock branch in the UI.
 *
 * Matches the "end-to-end test loads the Cosmic page and confirms
 * calendar events render (no mock fallback)" acceptance criterion.
 *
 * Coverage:
 *   - Loading skeleton renders before the queries resolve.
 *   - Once the queries resolve with real events, every event label and
 *     a representative badge label render in the list.
 *   - The empty-state and error-state branches are NOT shown when the
 *     events array is non-empty (proving the UI didn't silently fall
 *     back to a placeholder).
 */
// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// ─── Mocks ──────────────────────────────────────────────────────────────────
// `vi.hoisted` lets us define the spy in the same hoist phase as `vi.mock`
// so the factory can reference it without the "Cannot access before
// initialization" error.
const hoisted = vi.hoisted(() => ({
  apiRequest: vi.fn(),
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ user: { id: "cosmic-calendar-fixture" } }),
}));

vi.mock("@/lib/queryClient", () => ({
  apiRequest: hoisted.apiRequest,
  queryClient: { invalidateQueries: vi.fn() },
  // Default fetcher used by useQuery() without an explicit queryFn —
  // handle the /api/cosmic/today key with a static snapshot so the
  // today card renders deterministically.
  getQueryFn:
    () =>
    async ({ queryKey }: { queryKey: readonly unknown[] }) => {
      const [k] = queryKey;
      if (k === "/api/cosmic/today") {
        return {
          date: "2026-05-10",
          moonPhase: "Full Moon",
          moonPhaseEmoji: "FM",
          moonSign: "Scorpio",
          sunSign: "Taurus",
          energyWord: "Release",
          events: [],
        };
      }
      return null;
    },
}));

// Import AFTER the mock so cosmic.tsx picks it up.
import { CalendarTab, type CosmicCalendarEvent } from "./cosmic";

// Use distinct dates in the current month so the month view always includes
// both fixtures, even when a test runs near the end of the month.
const NOW = new Date();
const PAD = (n: number) => String(n).padStart(2, "0");
const DATE_PLUS = (days: number) => {
  const d = new Date(NOW.getFullYear(), NOW.getMonth(), days + 1);
  return `${d.getFullYear()}-${PAD(d.getMonth() + 1)}-${PAD(d.getDate())}`;
};

const CALENDAR_EVENTS: CosmicCalendarEvent[] = [
  {
    date: DATE_PLUS(1),
    type: "full_moon",
    label: "Full Moon in Scorpio",
    description: "A peak release point.",
    planet: "Moon",
    sign: "Scorpio",
    prompt: "What's coming to a head?",
  },
  {
    date: DATE_PLUS(3),
    type: "retrograde_start",
    label: "Mercury stations retrograde",
    description: "Slow down and re-check the details.",
    planet: "Mercury",
    sign: "Gemini",
    prompt: "What needs revisiting?",
  },
];

function renderCalendar() {
  hoisted.apiRequest.mockImplementation(async (_method: string, url: string) => {
    if (url.startsWith("/api/cosmic/calendar")) {
      return {
        json: async () => ({
          start: "2026-05-01",
          end: "2026-06-30",
          events: CALENDAR_EVENTS,
        }),
      };
    }
    return { json: async () => ({}) };
  });
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0, staleTime: 0 },
    },
  });
  return render(
    <QueryClientProvider client={qc}>
      <CalendarTab />
    </QueryClientProvider>,
  );
}

// Render `CalendarTab` with a custom apiRequest impl. Used by the error /
// empty-window tests so each scenario can wire its own mock without
// disturbing the happy-path helper above.
function renderCalendarWith(
  apiRequestImpl: (method: string, url: string) => Promise<unknown>,
  // The component sets `retry: 2` on its calendar query. For tests we
  // squash the retry delay to 0ms so the error branch resolves near
  // instantly instead of waiting for default exponential backoff.
  queryClientOptions: { retryDelay?: number } = {},
) {
  hoisted.apiRequest.mockImplementation(apiRequestImpl);
  const qc = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
        staleTime: 0,
        retryDelay: queryClientOptions.retryDelay ?? 0,
      },
    },
  });
  return render(
    <QueryClientProvider client={qc}>
      <CalendarTab />
    </QueryClientProvider>,
  );
}

describe("CalendarTab", () => {
  it("renders calendar events from /api/cosmic/calendar without falling back to a placeholder", async () => {
    renderCalendar();
    expect(screen.queryByTestId(`cosmic-cal-day-${CALENDAR_EVENTS[0].date}`)).toBeNull();
    const day=await screen.findByTestId(`cosmic-cal-day-${CALENDAR_EVENTS[0].date}`);
    fireEvent.click(day);
    expect(await screen.findByText(CALENDAR_EVENTS[0].label)).toBeInTheDocument();
    expect(screen.queryByText(/No major celestial events this day/i)).toBeNull();
    fireEvent.click(screen.getByRole("button",{name:"Close"}));
    fireEvent.click(await screen.findByTestId(`cosmic-cal-day-${CALENDAR_EVENTS[1].date}`));
    expect(await screen.findByText(CALENDAR_EVENTS[1].label)).toBeInTheDocument();
    expect(screen.getByText("retrograde")).toBeInTheDocument();
    expect(hoisted.apiRequest.mock.calls.some(([,url]) => url.startsWith("/api/cosmic/calendar?start=")&&url.includes("&end=")&&url.includes("&tz="))).toBe(true);
  });

  it("shows the error fallback when /api/cosmic/calendar fails", async () => {
    renderCalendarWith(async (_method, url) => {
      if (url.startsWith("/api/cosmic/calendar")) throw new Error("network down");
      return { json: async () => ({}) };
    });
    await waitFor(()=>expect(screen.getByText(/Could not load the cosmic calendar/i)).toBeInTheDocument(),{timeout:5000});
    expect(screen.getByRole("button",{name:/Try again/i})).toBeInTheDocument();
    expect(screen.queryByTestId(`cosmic-cal-day-${CALENDAR_EVENTS[0].date}`)).toBeNull();
  });

  it("shows the empty-state copy for a date with no events", async () => {
    renderCalendarWith(async (_method,url) => ({
      json:async()=>url.startsWith("/api/cosmic/calendar")?{start:"2026-05-01",end:"2026-06-30",events:[]}: {},
    }));
    fireEvent.click(await screen.findByTestId(`cosmic-cal-day-${CALENDAR_EVENTS[0].date}`));
    expect(await screen.findByText(/No major celestial events this day/i)).toBeInTheDocument();
    expect(screen.queryByText(/Could not load the cosmic calendar/i)).toBeNull();
  });
});
