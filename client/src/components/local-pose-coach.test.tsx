import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import LocalPoseCoach from "./local-pose-coach";
import { poseRuntimePath } from "@/lib/local-pose";

const detector = vi.hoisted(() => ({ detectForVideo: vi.fn(), close: vi.fn() }));
vi.mock("@mediapipe/tasks-vision", () => ({
  FilesetResolver: { forVisionTasks: vi.fn(async () => ({})) },
  PoseLandmarker: { createFromOptions: vi.fn(async () => detector) },
}));

// Only the detector, animation clock and model bytes are simulated. Exercise
// the actual frame loop, joint selection, rep state machine and visible cues.
let tick: FrameRequestCallback;
let time: number;
let video: HTMLVideoElement;
let reference: {current: HTMLVideoElement};
let view: ReturnType<typeof render>;
const model = vi.fn(async () => new Response(new Uint8Array([1])));
beforeEach(async () => {
  vi.clearAllMocks();
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => { tick = cb; return 14; });
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  vi.stubGlobal("fetch", model);
  video = document.createElement("video");
  Object.defineProperty(video, "readyState", { value: 3 });
  Object.defineProperties(video, { videoWidth:{value:480}, videoHeight:{value:600} });
  reference = {current:video};
  view = render(<LocalPoseCoach video={reference} move="curl" />);
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("stay in frame"));
  expect(model).toHaveBeenCalledWith(poseRuntimePath + "/pose.task", expect.objectContaining({ credentials: "omit" }));
  time = performance.now();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function frames(kind: "straight" | "bent" | "pair" | "missing", right = false) {
  const points = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
  points[11] = { x: 0, y: -1, z: 0, visibility: 1 };
  points[13].visibility = 1;
  points[15] = kind === "straight" ? { x: 0, y: 1, z: 0, visibility: 1 } : { x: 1, y: 0, z: 0, visibility: 1 };
  if (right) {
    for (const i of [11,13,15]) [points[i],points[i+1]] = [points[i+1],points[i]];
  }
  const worldLandmarks = kind === "pair" ? [points, points] : kind === "missing" ? [] : [points];
  const landmarks = worldLandmarks.map(pts=>pts.map(p=>({...p,x:.5+p.x*.2,y:.5+p.y*.2})));
  detector.detectForVideo.mockReturnValue({ worldLandmarks, landmarks });
  for (let i = 0; i < 2; i++) {
    video.currentTime += 0.2;
    act(() => tick(time += 200));
  }
}

it("pauses for another person or lost joints and resumes from a fresh movement", () => {
  frames("straight"); frames("bent");
  expect(screen.getByRole("status")).toHaveTextContent("Return to your starting position");
  frames("pair");
  expect(screen.getByRole("status")).toHaveTextContent("More than one person");
  frames("straight");
  expect(screen.getByText("0")).toBeVisible();
  frames("bent"); frames("missing");
  expect(screen.getByRole("status")).toHaveTextContent("Step back");
  frames("straight"); frames("bent"); frames("straight");
  expect(screen.getByText("1")).toBeVisible();
  cleanup();
  expect(detector.close).toHaveBeenCalledOnce();
  expect(cancelAnimationFrame).toHaveBeenCalledWith(14);
});

it("does not count a return after a frozen video or suspended frame loop", () => {
  frames("straight"); frames("bent"); frames("straight"); frames("bent");
  act(() => tick(time += 1800));
  expect(screen.getByRole("status")).toHaveTextContent("Video paused");
  frames("straight");
  expect(screen.getByText("1")).toBeVisible();
  frames("bent"); time += 2000; frames("straight");
  expect(screen.getByText("1")).toBeVisible();
  frames("bent"); frames("straight");
  expect(screen.getByText("2")).toBeVisible();
});

it("releases a failing detector and keeps a manual fallback", () => {
  detector.detectForVideo.mockImplementationOnce(() => { throw new Error("synthetic"); });
  act(() => tick(time += 200));
  expect(screen.getByRole("button", { name: "Retry coaching" })).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent("mirror");
  expect(detector.close).toHaveBeenCalledOnce();
  cleanup();
  expect(detector.close).toHaveBeenCalledOnce();
});

it("never assembles one rep from opposite arms", () => {
  frames("straight"); frames("bent"); frames("straight", true);
  expect(screen.getByText("0")).toBeVisible();
  frames("bent", true); frames("straight", true);
  expect(screen.getByText("1")).toBeVisible();
});

it("keeps a missing model local until the user requests a download", async () => {
  cleanup();
  model.mockClear();
  model.mockResolvedValueOnce(new Response("missing", {status:404}));
  Object.defineProperties(video, { videoWidth:{value:480}, videoHeight:{value:600} });
  view = render(<LocalPoseCoach video={{current:video}} move="curl" />);
  const download = await screen.findByRole("button",{name:/Download motion model/});
  expect(model).toHaveBeenCalledTimes(1);
  model.mockResolvedValueOnce(new Response("<html>",{headers:{"Content-Type":"text/html"}}));
  act(() => download.click());
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("stay in frame"));
  expect(model).toHaveBeenCalledTimes(3);
  expect(model).toHaveBeenLastCalledWith(expect.stringContaining("https://storage.googleapis.com/"),
    expect.objectContaining({credentials:"omit",referrerPolicy:"no-referrer"}));
});

it("does not show a measured zero while waiting for a usable starting position", () => {
  frames("bent");
  expect(screen.getByRole("status")).toHaveTextContent("enter reps manually");
  expect(screen.queryByText(/Estimated reps/)).toBeNull();
  frames("straight");
  expect(screen.getByText("0")).toBeVisible();
});

it("starts a new estimate on manual set confirmation without reopening the detector", () => {
  frames("straight"); frames("bent"); frames("straight"); frames("bent");
  expect(screen.getByText("1")).toBeVisible();
  view.rerender(<LocalPoseCoach video={reference} move="curl" setNumber={1} />);
  frames("straight");
  expect(screen.getByText("0")).toBeVisible();
  expect(detector.close).not.toHaveBeenCalled();
  expect(model).toHaveBeenCalledOnce();
});
