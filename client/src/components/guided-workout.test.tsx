import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { apiRequest } from "@/lib/queryClient";
import { GuidedWorkout } from "./guided-workout";

vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ user: { id: "fictional-owner" } }) }));
vi.mock("@/lib/queryClient", () => ({ apiRequest: vi.fn() }));

it("offers two exact scheduled workouts and keeps manual practice separate", async () => {
  vi.mocked(apiRequest).mockImplementation(async (_method, url) => {
    if (!url.includes("/agenda?")) return Response.json([]);
    return Response.json({ items: [
      {
        id: "first-workout", kind: "event", eventType: "workout", title: "Morning mobility",
        start: "2027-01-01T17:00:00.000Z", end: "2027-01-01T17:30:00.000Z",
        calendarSource: { eventId: "owned-one-off", occurrenceStart: null },
      },
      {
        id: "second-workout", kind: "event", eventType: "workout", title: "Evening strength",
        start: "2027-01-02T01:00:00.000Z", end: "2027-01-02T01:30:00.000Z",
        calendarSource: { eventId: "owned-series", occurrenceStart: "2027-01-02T01:00:00.000Z", timezone: "America/Los_Angeles" },
      },
    ] });
  });
  render(<QueryClientProvider client={new QueryClient()}><GuidedWorkout /></QueryClientProvider>);

  const scheduled = await screen.findByRole("region", { name: "Scheduled workouts" });
  const first = within(scheduled).getByRole("link", { name: /^Open Morning mobility/ });
  const second = within(scheduled).getByRole("link", { name: /^Open Evening strength/ });
  const params = (element: HTMLElement) => new URL(element.getAttribute("href")!, "https://dwai.invalid").searchParams;
  expect(params(first).get("selected")).toBe("owned-one-off");
  expect(params(first).has("occurrence")).toBe(false);
  expect(params(second).get("selected")).toBe("owned-series");
  expect(params(second).get("occurrence")).toBe("2027-01-02T01:00:00.000Z");
  expect(params(second).get("zone")).toBe("America/Los_Angeles");
  expect(within(scheduled).queryByRole("button", { name: "Practice with DW" })).toBeNull();
  expect(screen.getByRole("button", { name: "Practice with DW" })).toBeVisible();
});
