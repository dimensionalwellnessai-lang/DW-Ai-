import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CosmicHubPage from "./cosmic";
import { apiRequest } from "@/lib/queryClient";

vi.mock("@/components/page-header", () => ({ PageHeader: () => null }));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ user: { id: "cosmic-fictional-owner" }, isLoading: false, isAuthenticated: true }) }));
vi.mock("@/lib/queryClient", () => ({ apiRequest: vi.fn(), queryClient: { invalidateQueries: vi.fn() } }));

const birthDate = "1990-06-15";

function openCosmic(allowed: boolean) {
  vi.stubGlobal("fetch", vi.fn(async (path: string) => path === "/api/cosmic/consent"
    ? Response.json({ useAstrologyInGuidance: allowed, useNumerologyInGuidance: false })
    : Response.json({ birthDate, birthTime: "08:30", birthCity: "Fictional city", houseSystem: "whole-sign", zodiacSystem: "tropical" })));
  vi.mocked(apiRequest).mockImplementation(async (_method, path) => path === "/api/chat/smart"
    ? Response.json({ response: "A fictional reflection." }) : Response.json({ events: [] }));
  render(<QueryClientProvider client={new QueryClient()}><CosmicHubPage /></QueryClientProvider>);
}

const requestedReadings = () => vi.mocked(apiRequest).mock.calls.filter(([method, path]) => method === "POST" && path === "/api/chat/smart");

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/cosmic");
  vi.clearAllMocks();
});
afterEach(() => { vi.unstubAllGlobals(); });

it("keeps opening, choosing a timeframe and switching Cosmic tabs read-only", async () => {
  openCosmic(false);
  await waitFor(() => expect(screen.queryByTestId("button-add-birth-details")).toBeNull());
  expect(requestedReadings()).toHaveLength(0);
  fireEvent.click(screen.getByTestId("button-reading-month"));
  expect(requestedReadings()).toHaveLength(0);

  fireEvent.mouseDown(screen.getByRole("tab", { name: "Astrology" }), { button: 0, ctrlKey: false });
  await screen.findByRole("button", { name: "Ask DW for a daily reading" });
  expect(window.location.search).toBe("?tab=astrology");
  expect(requestedReadings()).toHaveLength(0);

  fireEvent.click(screen.getByRole("button", { name: "Ask DW for a daily reading" }));
  await screen.findByText("A fictional reflection.");
  expect(requestedReadings()).toHaveLength(1);
  expect(requestedReadings()[0]?.[2]).toMatchObject({ cosmicConsent: { useAstrologyInGuidance: false, useNumerologyInGuidance: false } });
  expect(JSON.stringify(requestedReadings()[0]?.[2])).not.toMatch(/Sun sign:|Fictional city|1990-06-15/);
});

it("uses only derived chart details on a deliberate request when guidance consent is enabled", async () => {
  openCosmic(true);
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Astrology" }), { button: 0, ctrlKey: false });
  await waitFor(() => expect(screen.getByRole("switch", { name: "Use cosmic insights in guidance" })).toBeChecked());
  expect(requestedReadings()).toHaveLength(0);

  fireEvent.click(screen.getByRole("button", { name: "Ask DW for a daily reading" }));
  await screen.findByText("A fictional reflection.");
  expect(requestedReadings()).toHaveLength(1);
  const body = JSON.stringify(requestedReadings()[0]?.[2]);
  expect(body).toContain("Sun sign:");
  expect(body).not.toMatch(/Life Path number:|Fictional city|1990-06-15/);
});
