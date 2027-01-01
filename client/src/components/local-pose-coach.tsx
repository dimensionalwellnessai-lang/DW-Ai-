import { useEffect, useState, type RefObject } from "react";
import {
  initialRepEstimate, poseModelUrl, poseRuntimePath, trackedBend, trackRep, type CoachedMove,
} from "@/lib/local-pose";

export default function LocalPoseCoach({ video, move }: {
  video: RefObject<HTMLVideoElement>;
  move: CoachedMove;
}) {
  const [status, setStatus] = useState("Loading the on-device coach…");
  const [reps, setReps] = useState(0);
  const [tracking,track] = useState(false);
  const [retry,reset] = useState(0);

  useEffect(() => {
    setReps(0);track(false);setStatus("Loading the on-device coach…");
    const abort = new AbortController();
    let detector: import("@mediapipe/tasks-vision").PoseLandmarker | undefined;
    let frame = 0;
    let lastTime = -1;
    let lastRun = -Infinity;
    let lastFrame = 0;
    let stalled = false;
    let estimate = initialRepEstimate;

    function inspect(now: number) {
      if (abort.signal.aborted || !detector) return;
      const input = video.current;
      // A muted or frozen track can remain live. Never join two halves of a
      // movement across the gap, even after a suspended animation loop resumes.
      if (!stalled && now - lastFrame > 1500) {
        stalled = true;
        estimate = trackRep(move, estimate, null);
        track(false);
        setStatus("Video paused. Check the preview or reopen the camera. Rep counting will resume with a new movement.");
      }
      if (input && input.readyState >= 2 && input.currentTime !== lastTime && now - lastRun >= 140) {
        lastRun = lastFrame = now;
        stalled = false;
        lastTime = input.currentTime;
        try {
          const poses = detector.detectForVideo(input, now).worldLandmarks;
          const angle = trackedBend(move, poses.length === 1 ? poses[0] : undefined);
          estimate = trackRep(move, estimate, angle);
          track(angle!==null);
          setReps(estimate.reps);
          setStatus(poses.length>1 ? "More than one person is visible. Rep counting is paused." : angle === null
            ? "Step back or turn sideways so the camera can see the joints."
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
  }, [move, video, retry]);

  return (
    <div className="rounded-lg border p-3 text-sm">
      <p role="status">{status}</p>
      {(tracking||reps>0)&&<p>Estimated reps <strong>{reps}</strong></p>}
      {status.includes("unavailable")&&<button type="button" className="dw-chip" onClick={()=>reset(n=>n+1)}>Retry coaching</button>}
      <p className="mt-1 text-xs text-muted-foreground">
        Use the estimate as a cue. It cannot judge form or tell whether a movement is safe for you.
      </p>
    </div>
  );
}
