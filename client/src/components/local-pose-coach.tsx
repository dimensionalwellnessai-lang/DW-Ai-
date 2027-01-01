import { isBundledIOS } from "@/lib/bundled-ios";
import { useEffect, useRef, useState, type RefObject } from "react";
import {
  createPoseTracker, poseModelUrl, poseRuntimePath, type CoachedMove,
} from "@/lib/local-pose";

export default function LocalPoseCoach({ video, move, setNumber }: {
  setNumber?: number;
  video: RefObject<HTMLVideoElement>;
  move: CoachedMove;
}) {
  const [status, setStatus] = useState("Loading the on-device coach…");
  const [reps, setReps] = useState(0);
  const [tracking,track] = useState(false);
  const [download, allowDownload] = useState(false);
  const [missing, setMissing] = useState(false);
  const [retry,reset] = useState(0);

  const trackerRef = useRef<ReturnType<typeof createPoseTracker>>();
  // Logging a set is always a manual action. Clear only the estimate, never
  // reacquire the camera or redownload a model between sets.
  useEffect(() => {
    trackerRef.current = createPoseTracker(move);
    setReps(0);
    track(false);
  }, [move, setNumber, retry, download]);

  useEffect(() => {
    setMissing(false);setReps(0);track(false);setStatus("Loading the on-device coach…");
    const abort = new AbortController();
    let detector: import("@mediapipe/tasks-vision").PoseLandmarker | undefined;
    let frame = 0;
    let lastTime = -1;
    let lastRun = -Infinity;
    let lastFrame = 0;
    let stalled = false;


    function inspect(now: number) {
      if (abort.signal.aborted || !detector) return;
      const input = video.current;
      // A muted or frozen track can remain live. Never join two halves of a
      // movement across the gap, even after a suspended animation loop resumes.
      if (!stalled && now - lastFrame > 1500) {
        stalled = true;
        trackerRef.current?.reset();
        track(false);
        setStatus("Video paused. Check the preview or reopen the camera. Rep counting will resume with a new movement.");
      }
      if (input && input.readyState >= 2 && input.currentTime !== lastTime && now - lastRun >= 140) {
        lastRun = lastFrame = now;
        stalled = false;
        lastTime = input.currentTime;
        try {
          const result = detector.detectForVideo(input, now);
          const estimate = trackerRef.current!.frame(result, input.videoWidth, input.videoHeight);
          track(estimate.phase !== "waiting");
          setReps(estimate.reps);
          setStatus(result.worldLandmarks.length>1 ? "More than one person is visible. Rep counting is paused." : !estimate.visible
            ? "Step back until the full movement is visible. Hold still at the start."
            : estimate.phase === "waiting"
              ? "Hold your starting position for a moment. Adjust the camera or enter reps manually."
            : estimate.phase === "bent"
              ? "Return to your starting position when comfortable."
              : "Move at your own pace.");
        } catch {
          track(false);setStatus("Camera coaching is unavailable. You can keep using the mirror.");
          detector.close();
          detector = undefined;
          return;
        }
      }
      frame = requestAnimationFrame(inspect);
    }

    async function start() {
      try {
        const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
        const files = await FilesetResolver.forVisionTasks(poseRuntimePath);
        const request = { credentials: "omit", referrerPolicy: "no-referrer", signal: abort.signal } as const;
        let model = await fetch(poseRuntimePath + "/pose.task", request);
        if (!model.ok || model.headers.get("Content-Type")?.includes("text/html")) {
          if (abort.signal.aborted) return;
          if (!download || isBundledIOS()) {
            setMissing(true);
            setStatus("Camera coaching is unavailable without the motion model. Use the mirror and enter reps manually.");
            return;
          }
          model = await fetch(poseModelUrl, request);
        }
        if (!model.ok) throw new Error("Pose model unavailable");
        const bytes = new Uint8Array(await model.arrayBuffer());
        if (abort.signal.aborted) return;
        const loaded = await PoseLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetBuffer: bytes, delegate: "CPU" },
          runningMode: "VIDEO",
          numPoses: 2,
        });
        if (abort.signal.aborted) {
          loaded.close();
          return;
        }
        detector = loaded;
        lastFrame = performance.now();
        setStatus("Turn sideways and stay in frame.");
        frame = requestAnimationFrame(inspect);
      } catch {
        if (!abort.signal.aborted) setStatus("Camera coaching is unavailable. You can keep using the mirror.");
      }
    }

    void start();
    return () => {
      abort.abort();
      cancelAnimationFrame(frame);
      detector?.close();
    };
  }, [move, video, retry, download]);

  return (
    <div className="rounded-lg border p-3 text-sm">
      <p role="status">{status}</p>
      {(tracking||reps>0)&&<p>Estimated reps <strong>{reps}</strong></p>}
      {missing && !isBundledIOS() && (
        <button type="button" className="dw-chip" onClick={() => allowDownload(true)}>
          Download motion model from Google
        </button>
      )}
      {status.includes("unavailable")&&<button type="button" className="dw-chip" onClick={()=>reset(n=>n+1)}>Retry coaching</button>}
      <p className="mt-1 text-xs text-muted-foreground">
        Estimates are never saved automatically. Enter your own count to log a set. DW can’t judge form or safety.
      </p>
    </div>
  );
}
