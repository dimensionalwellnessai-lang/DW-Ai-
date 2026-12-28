import { it, expect, vi, afterEach } from "vitest";
import { render, screen, act, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TogetherHost, TogetherButton } from "./together";
import { interceptTogether } from "@/lib/together";
import { LocalControls } from "./together-media";
import { apiRequest } from "@/lib/queryClient";
import type { RecordState } from "@shared/together";
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ user: { id: "one" } }) }));
vi.mock("@/lib/queryClient", () => ({ apiRequest: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it("launches by chat, checkpoints only with consent, resumes and never silently replaces", async () => {
  let state: RecordState = { revision: 0, session: null };
  vi.mocked(apiRequest).mockImplementation(async (method, url, data) => {
    if (url.includes("agenda")) return Response.json({ items: [], uncertain: [] });
    if (method === "PUT") {
      const r = data as RecordState;
      state = { revision: r.revision + 1, session: r.session };
    }
    return Response.json(state);
  });
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <TogetherHost owner="one" />
      <TogetherButton />
    </QueryClientProvider>
  );
  act(() => {
    expect(interceptTogether("Clean with me")).toBe(true);
  });
  fireEvent.click(await screen.findByText("Start together"));
  expect(await screen.findByText(/Step 1 of/)).toBeTruthy();
  fireEvent.click(screen.getByText("Done with this step"));
  await screen.findByText(/Step 2 of/);
  fireEvent.click(screen.getByText("Pause & close"));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  act(() => {
    interceptTogether("Cook with me");
  });
  await screen.findByText(/Step 2 of/);
  expect(state.session?.plan.kind).toBe("clean");
  fireEvent.click(screen.getByText("Choose another activity"));
  fireEvent.click(await screen.findByText("Replace saved session and start"));
  await waitFor(() => expect(state.session?.plan.kind).toBe("cook"));
  expect(state.session?.marks).toEqual([]);
});
it("acquires camera only on request and releases tracks on close", async () => {
  const stop = vi.fn(),
    getUserMedia = vi.fn(async () => ({ getTracks: () => [{ stop }] }));
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  const view = render(<LocalControls prompt="Test" onCommand={() => {}} />);
  expect(getUserMedia).not.toHaveBeenCalled();
  await act(async () => {
    fireEvent.click(screen.getByText("Open camera mirror"));
  });
  expect(getUserMedia).toHaveBeenCalledWith({ video: { facingMode: "user" }, audio: false });
  view.unmount();
  expect(stop).toHaveBeenCalled();
});
it("does not start a voice service lacking on-device support", () => {
  const start = vi.fn();
  vi.stubGlobal(
    "SpeechRecognition",
    class {
      start = start;
    }
  );
  render(<LocalControls prompt="Test" onCommand={() => {}} />);
  fireEvent.click(screen.getByText("Enable voice commands"));
  expect(start).not.toHaveBeenCalled();
  expect(screen.getByRole("status").textContent).toContain("unavailable");
});
it("keeps a recipe timer and current instruction across pause and resume", async () => {
  const client = new QueryClient();
  let state: RecordState = { revision: 0, session: null };
  vi.mocked(apiRequest).mockImplementation(async (method, url, data) => {
    if (url.includes("agenda")) return Response.json({ items: [], uncertain: [] });
    if (method === "PUT") {
      const r = data as RecordState;
      state = { revision: r.revision + 1, session: r.session };
    }
    return Response.json(state);
  });
  render(
    <QueryClientProvider client={client}>
      <TogetherHost owner="one" />
      <TogetherButton
        plan={{ kind: "cook", title: "Recipe", steps: [{ text: "Stir gently", seconds: 125 }] }}
      />
    </QueryClientProvider>
  );
  fireEvent.click(screen.getByText("Do it with DW"));
  fireEvent.click(await screen.findByText("Start together"));
  fireEvent.click(await screen.findByText("Start / resume"));
  await screen.findByText("Pause");
  fireEvent.click(screen.getByText("Pause & close"));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(state.session?.deadline).toBeNull();
  expect(state.session?.marks).toEqual([]);
  expect(state.session?.remaining).toBeGreaterThan(115);
  fireEvent.click(screen.getByText("Do it with DW"));
  expect(await screen.findByText("Stir gently")).toBeTruthy();
});
