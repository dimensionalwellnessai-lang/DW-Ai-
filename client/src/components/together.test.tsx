import { it, expect, vi, afterEach } from "vitest";
import { render, screen, act, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TogetherHost, TogetherButton } from "./together";
import { interceptTogether } from "@/lib/together";
import { CalendarTogetherButton } from "./calendar-together-button";
import { LocalControls } from "./together-media";
import { FormCheckDialog } from "./form-check-dialog";
import { apiRequest } from "@/lib/queryClient";
import { begin, starter, type RecordState } from "@shared/together";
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

it("opens the exact Calendar workout before any write, separates resources, and resumes its saved step", async () => {
  const previous = begin(starter("clean"));
  let state: RecordState = { revision: 1, session: previous };
  const request = vi.mocked(apiRequest);
  request.mockClear();
  request.mockImplementation(async (method, url, data) => {
    if (url.endsWith("conversation-readiness")) return Response.json({ providerEnabled: false });
    if (method === "PUT") {
      const next = data as RecordState;
      state = { revision: next.revision + 1, session: next.session };
    }
    return Response.json(state);
  });
  const event = {
    id: "workout-1",
    title: "Fictional strength practice",
    eventType: "workout",
    startTime: "2026-12-30T17:00:00Z",
    description: "Lay out your resistance band.\nhttps://example.test/demo\nDo six slow rows.",
  };
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TogetherHost owner="one" />
      <CalendarTogetherButton event={event} />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Do this with DW" }));
  expect(await screen.findByRole("heading", { name: event.title })).toBeVisible();
  expect(screen.getByTestId("scheduled-first-step")).toHaveTextContent("Lay out your resistance band.");
  expect(screen.queryByRole("button", { name: /^Clean$/ })).toBeNull();
  expect(screen.queryByRole("heading", { name: previous.plan.title })).toBeNull();
  expect(state.session).toBe(previous);

  fireEvent.click(screen.getByText("Resources"));
  expect(screen.getByRole("link", { name: "example.test" })).toHaveAttribute("href", "https://example.test/demo");
  const start = screen.getByRole("button", { name: "Start this activity" });
  await waitFor(() => expect(start).toBeEnabled());
  fireEvent.click(start);
  expect(request.mock.calls.some(([method]) => method === "PUT")).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Replace saved session and start" }));
  expect(await screen.findByTestId("scheduled-guided-runner")).toBeVisible();
  expect(state.session?.plan.calendarSource).toEqual({ eventId: event.id, occurrenceStart: null });
  expect(state.session?.plan.steps.map(step => step.text)).toEqual(["Lay out your resistance band.", "Do six slow rows."]);
  fireEvent.click(screen.getByRole("button", { name: "Done with this step" }));
  await screen.findByText("Do six slow rows.");
  fireEvent.click(screen.getByRole("button", { name: "Pause & close" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  fireEvent.click(screen.getByRole("button", { name: "Do this with DW" }));
  expect(await screen.findByText("Step 2 of 2")).toBeVisible();
  expect(screen.getByText("Do six slow rows.")).toBeVisible();
  expect(screen.queryByTestId("scheduled-guided-preview")).toBeNull();
});

it("opens a newer scheduled routine in context without displaying a saved same-titled occurrence", async () => {
  const routine = {
    kind: "ready" as const,
    title: "Evening reset",
    steps: [{ text: "Put the book on the desk.", seconds: 0 }],
    scheduledSource: {
      kind: "routine" as const, id: "routine-1", occurrenceStart: "2026-12-30T01:00:00.000Z", timezone: "America/Los_Angeles",
    },
  };
  const previous = begin({
    ...routine,
    steps: [{ text: "Previous routine instruction.", seconds: 0 }],
    scheduledSource: { ...routine.scheduledSource, occurrenceStart: "2026-12-29T01:00:00.000Z" },
  });
  let state: RecordState = { revision: 1, session: previous };
  vi.mocked(apiRequest).mockImplementation(async (method, _url, data) => {
    if (method === "PUT") {
      const next = data as RecordState;
      state = { revision: next.revision + 1, session: next.session };
    }
    return Response.json(state);
  });
  render(<QueryClientProvider client={new QueryClient()}>
    <TogetherHost owner="one" />
    <TogetherButton plan={routine} />
  </QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Do it with DW" }));
  expect(await screen.findByText("A scheduled routine")).toBeVisible();
  expect(screen.getByTestId("scheduled-first-step")).toHaveTextContent("Put the book on the desk.");
  expect(screen.queryByText("Previous routine instruction.")).toBeNull();
  const start = screen.getByRole("button", { name: "Start this activity" });
  await waitFor(() => expect(start).toBeEnabled());
  fireEvent.click(start);
  expect(state.session).toBe(previous);
  fireEvent.click(screen.getByRole("button", { name: "Replace saved session and start" }));
  expect(await screen.findByTestId("scheduled-guided-runner")).toBeVisible();
  expect(state.session?.plan.scheduledSource).toEqual(routine.scheduledSource);
  expect(screen.queryByText("Report how it went")).toBeNull();
});
function testCamera(facingMode: "user" | "environment") {
  const track = Object.assign(new EventTarget(), {
    stop: vi.fn(), getSettings: () => ({ facingMode }), readyState: "live",
  });
  const feed = { getTracks: () => [track], getVideoTracks: () => [track] };
  return { track, feed };
}

function testMediaDevices(getUserMedia: () => unknown) {
  vi.stubGlobal("navigator", {
    mediaDevices: { getUserMedia, getSupportedConstraints: () => ({ facingMode: true }) },
  });
}

it("opens the physical rear camera on request and releases tracks before switching and closing", async () => {
  const front = testCamera("user");
  const rear = testCamera("environment");
  const getUserMedia = vi.fn()
    .mockResolvedValueOnce(front.feed)
    .mockImplementationOnce(async () => {
      expect(front.track.stop).toHaveBeenCalledOnce();
      return rear.feed;
    });
  testMediaDevices(getUserMedia);
  render(<LocalControls prompt="Test" onCommand={() => {}} />);
  expect(getUserMedia).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Open camera mirror" }));
  const switchCamera = await screen.findByRole("button", { name: "Switch to rear camera" });
  const player = screen.getByLabelText<HTMLVideoElement>("Local mirror");
  expect(getUserMedia).toHaveBeenNthCalledWith(1, { video: { facingMode: { ideal: "user" } }, audio: false });
  expect(player.srcObject).toBe(front.feed);
  expect(player.classList.contains("-scale-x-100")).toBe(true);
  switchCamera.focus();
  fireEvent.click(switchCamera);
  const switchBack = await screen.findByRole("button", { name: "Switch to front camera" });
  expect(getUserMedia).toHaveBeenNthCalledWith(2, { video: { facingMode: { exact: "environment" } }, audio: false });
  expect(player.srcObject).toBe(rear.feed);
  expect(player.classList.contains("-scale-x-100")).toBe(false);
  expect(document.activeElement).toBe(switchBack);
  fireEvent.click(screen.getByRole("button", { name: "Close camera" }));
  expect(rear.track.stop).toHaveBeenCalledOnce();
  expect(player.srcObject).toBeNull();
  expect(screen.queryByLabelText("Local mirror")).toBeNull();
});

it("restores the front camera when the device has no rear camera and releases it on page hide", async () => {
  const front = testCamera("user");
  const restored = testCamera("user");
  const getUserMedia = vi.fn()
    .mockResolvedValueOnce(front.feed)
    .mockRejectedValueOnce(new DOMException("Missing camera", "OverconstrainedError"))
    .mockResolvedValueOnce(restored.feed);
  testMediaDevices(getUserMedia);
  render(<LocalControls prompt="Test" onCommand={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "Open camera mirror" }));
  fireEvent.click(await screen.findByRole("button", { name: "Switch to rear camera" }));
  await screen.findByText("Rear camera is unavailable. Front camera is active.");
  expect(getUserMedia).toHaveBeenNthCalledWith(3, { video: { facingMode: { ideal: "user" } }, audio: false });
  expect(screen.getByLabelText<HTMLVideoElement>("Local mirror").srcObject).toBe(restored.feed);
  act(() => window.dispatchEvent(new Event("pagehide")));
  expect(restored.track.stop).toHaveBeenCalledOnce();
  expect(screen.queryByLabelText("Local mirror")).toBeNull();
});

it("stops a pending stream if the user closes the preview while permission is pending", async () => {
  const late = testCamera("user");
  let allow!: (feed: typeof late.feed) => void;
  const getUserMedia = vi.fn(() => new Promise<typeof late.feed>((resolve) => { allow = resolve; }));
  testMediaDevices(getUserMedia);
  render(<LocalControls prompt="Test" onCommand={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "Open camera mirror" }));
  fireEvent.click(screen.getByRole("button", { name: "Close camera" }));
  await act(async () => { allow(late.feed); });
  expect(late.track.stop).toHaveBeenCalledOnce();
  expect(screen.queryByLabelText("Local mirror")).toBeNull();
});

it("shows a recovery action after permission is denied without retrying on its own", async () => {
  const getUserMedia = vi.fn().mockRejectedValue(new DOMException("Permission denied", "NotAllowedError"));
  testMediaDevices(getUserMedia);
  render(<LocalControls prompt="Test" onCommand={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "Open camera mirror" }));
  await screen.findByText(/Allow access in your device or browser settings/);
  expect(getUserMedia).toHaveBeenCalledOnce();
  expect(screen.getByRole("button", { name: "Open camera mirror" })).toBeTruthy();
});
it("keeps Form Check on device until a camera and frame sharing are explicitly enabled", async () => {
  const rear = testCamera("environment");
  const getUserMedia = vi.fn().mockResolvedValue(rear.feed);
  testMediaDevices(getUserMedia);
  const request = vi.mocked(apiRequest);
  request.mockClear();
  request.mockImplementation(async (method) => method === "GET"
    ? Response.json({ available: true })
    : Response.json({ analysis: "Keep your feet stable." }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/jpeg;base64,SyntheticFrame");
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FormCheckDialog open onClose={() => undefined} exerciseName="Mini squat" />
    </QueryClientProvider>,
  );

  const analyze = () => screen.getByRole<HTMLButtonElement>("button", { name: "Analyze my form" });
  expect(screen.getByRole("dialog", { name: "Workout form check" })).toBeTruthy();
  expect(getUserMedia).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Start camera" }));
  await screen.findByText("Rear camera");
  expect(analyze().disabled).toBe(true);
  expect(request.mock.calls.every(([method]) => method === "GET")).toBe(true);
  const consent = screen.getByRole<HTMLInputElement>("checkbox", { name: "Allow DW to send camera frames for AI feedback" });
  await waitFor(() => expect(consent.disabled).toBe(false));
  const video = screen.getByLabelText<HTMLVideoElement>("Workout camera preview");
  Object.defineProperties(video, {
    readyState: { value: 2 }, videoWidth: { value: 720 }, videoHeight: { value: 960 },
  });
  fireEvent.click(consent);
  fireEvent.click(analyze());
  await screen.findByText("Keep your feet stable.");
  expect(request.mock.calls.filter(([method]) => method === "POST")).toHaveLength(1);
  expect(request).toHaveBeenCalledWith("POST", "/api/body-scan/analyze", {
    photoDataUrl: "data:image/jpeg;base64,SyntheticFrame", photoConsent: true, exercise: "Mini squat",
  });
  fireEvent.click(screen.getByRole("button", { name: "Turn off camera" }));
  expect(rear.track.stop).toHaveBeenCalledOnce();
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
