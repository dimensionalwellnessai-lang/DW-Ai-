import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { OperatingCycleCard } from "../OperatingCycleCard";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { buildOperatingCycle, type CycleInput } from "@shared/operating-cycle";

vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ user: { id: "test-person" } }) }));
vi.mock("@/lib/queryClient", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/queryClient")>();
  return { ...actual, apiRequest: vi.fn() };
});
const api = vi.mocked(apiRequest);
const initial = (): CycleInput => ({
  pillars: [],
  goals: [{ id: "g", title: "Practice a skill" }],
  projects: [],
  lifeProjects: [],
  insights: [],
  followups: [],
  tasks: [],
  events: [],
  blocks: [],
  habits: [{ id: "h", title: "Read daily", frequency: "daily" }],
  habitLogs: [],
});
const snapshot = (input: CycleInput) =>
  buildOperatingCycle(input, Date.now(), Intl.DateTimeFormat().resolvedOptions().timeZone);
const response = (data: unknown) =>
  new Response(JSON.stringify(data), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
function show() {
  return render(
    <QueryClientProvider client={queryClient}>
      <OperatingCycleCard />
    </QueryClientProvider>
  );
}
describe("headquarters dashboard", () => {
  beforeEach(() => {
    api.mockReset();
    queryClient.clear();
  });
  afterEach(() => {
    cleanup();
    queryClient.clear();
  });
  it("shows transformation and maintenance together and does not write on mount or opening a proposal", async () => {
    api.mockResolvedValue(response(snapshot(initial())));
    // Return a fresh response for each request.
    api.mockImplementation(async () => response(snapshot(initial())));
    show();
    expect(await screen.findByText("Read daily")).toBeTruthy();
    expect(screen.getByText("Maintain what matters")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Review next action" }));
    expect(screen.getByRole("button", { name: "Approve & schedule" })).toBeTruthy();
    expect(api.mock.calls.every(([method]) => method === "GET")).toBe(true);
  });
  it("submits only after approval and refreshes the saved plan", async () => {
    let input = initial();
    api.mockImplementation(async (method, url, body) => {
      if (method === "POST") {
        expect(url).toBe("/api/operating-cycle/actions");
        expect(body).toMatchObject({ kind: "goal", id: "g" });
        input = { ...input, tasks: [{ id: "saved", title: "Practice a skill", goalId: "g" }] };
        return response({ taskId: "saved", eventId: "event" });
      }
      return response(snapshot(input));
    });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Review next action" }));
    fireEvent.click(screen.getByRole("button", { name: "Approve & schedule" }));
    await waitFor(() =>
      expect(api.mock.calls.filter(([method]) => method === "POST")).toHaveLength(1)
    );
    expect(await screen.findByText(/You have work in progress/)).toBeTruthy();
  });
  it("exposes a scheduling conflict without claiming success", async () => {
    api.mockImplementation(async (method) => {
      if (method === "POST")
        throw new Error('409: {"error":"That time overlaps your existing schedule."}');
      return response(snapshot(initial()));
    });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Review next action" }));
    fireEvent.click(screen.getByRole("button", { name: "Approve & schedule" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That time overlaps your existing schedule."
    );
    expect(screen.getByRole("button", { name: "Approve & schedule" })).toBeTruthy();
  });
});
