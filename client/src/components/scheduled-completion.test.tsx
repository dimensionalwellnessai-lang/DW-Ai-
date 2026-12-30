import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { CycleAgendaItem } from "@shared/operating-cycle";
import { occurrenceKey } from "@shared/transitions";
import { ScheduledCompletion } from "./scheduled-completion";

vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ user: { id: "owner-fixture" } }) }));
vi.mock("@/lib/queryClient", () => ({ apiRequest: vi.fn() }));
afterEach(() => { vi.clearAllMocks(); });

const start = "2027-01-01T17:00:00.000Z";
const end = "2027-01-01T17:30:00.000Z";
const timezone = "America/Los_Angeles";
const task: CycleAgendaItem = { id: "row-task", taskId: "actual-task", title: "File notes", kind: "task", start, end, completed: false };
const routine: CycleAgendaItem = {
  id: "row-routine", scheduleBlockId: "actual-block", title: "Morning routine", kind: "routine", start, end,
  routineTransition: { status: "ready", revision: 2 },
};

function renderItem(item: CycleAgendaItem) {
  return render(<QueryClientProvider client={new QueryClient()}><ScheduledCompletion item={item} timezone={timezone} /></QueryClientProvider>);
}

it("marks the exact selected task in its existing store", async () => {
  vi.mocked(apiRequest).mockResolvedValue(Response.json({ id: "actual-task", userId: "owner-fixture", isCompleted: true }));
  renderItem(task);

  fireEvent.click(screen.getByRole("button", { name: "Mark task complete" }));
  await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(1));
  expect(apiRequest).toHaveBeenCalledWith("PATCH", "/api/tasks/actual-task", { isCompleted: true, status: "done" });
});

it("does not treat a Calendar outcome as completion of the linked task", async () => {
  vi.mocked(apiRequest).mockResolvedValue(Response.json({ id: "actual-task", userId: "owner-fixture", isCompleted: true }));
  renderItem({ ...task, kind: "event", calendarSource: { eventId: "calendar-owned", occurrenceStart: null }, completed: true, taskCompleted: false });

  fireEvent.click(screen.getByRole("button", { name: "Mark linked task complete" }));
  await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(1));
  expect(apiRequest).toHaveBeenCalledWith("PATCH", "/api/tasks/actual-task", { isCompleted: true, status: "done" });
});

it("reports a routine by exact occurrence and revision and offers safe refresh on conflict", async () => {
  vi.mocked(apiRequest).mockRejectedValue(new Error("409: raw internal message"));
  renderItem(routine);

  fireEvent.click(screen.getByRole("button", { name: "Mark routine complete" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("This activity changed. Check the schedule before trying again.");
  expect(screen.queryByText("raw internal message")).toBeNull();
  expect(apiRequest).toHaveBeenCalledTimes(1);
  expect(apiRequest).toHaveBeenCalledWith("POST", "/api/transitions/action", {
    key: occurrenceKey("routine", "actual-block", start, end), revision: 2, action: "complete", routineTimezone: timezone,
  });
});

it("only displays a result for the recorded routine occurrence and excludes external tasks", () => {
  renderItem({ ...task, external: true });
  expect(screen.queryByRole("button")).toBeNull();
  renderItem({ ...routine, routineTransition: { status: "completed", revision: 3 } });
  expect(screen.getByRole("status")).toHaveTextContent("Routine completed");
  expect(screen.queryByRole("button")).toBeNull();
});
