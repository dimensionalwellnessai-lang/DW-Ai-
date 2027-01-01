import type { Move } from "@shared/guided-workout";

export const poseRuntimePath = "/assets/dwai-pose-0.10.32";
export const poseModelUrl =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

export type CoachedMove = Extract<Move, "curl" | "mini">;
export function supportsPose(move?: Move): move is CoachedMove {
  return move === "curl" || move === "mini";
}

type Joint = { x: number; y: number; z: number; visibility?: number };

const jointGroups = {
  curl: [
    [11, 13, 15],
    [12, 14, 16],
  ],
  mini: [
    [23, 25, 27],
    [24, 26, 28],
  ],
};

export function trackedBend(move: CoachedMove, points?: readonly Joint[]): number | null {
  return visibleBend(move, points)?.angle ?? null;
}

// Keep following one limb while it remains visible, even if the other
// side gains confidence. A change of limb starts a new movement.
export function visibleBend(move: CoachedMove, points?: readonly Joint[], preferred?: number) {
  const sides = jointGroups[move].map((group) => group.map((index) => points?.[index]));
  const candidates = sides.flatMap(([a, pivot, c], side) => {
    if (!a || !pivot || !c) return [];
    const visible = Math.min(a.visibility ?? 0, pivot.visibility ?? 0, c.visibility ?? 0);
    if (!Number.isFinite(visible) || visible < 0.65) return [];
    const u = [a.x - pivot.x, a.y - pivot.y, a.z - pivot.z];
    const v = [c.x - pivot.x, c.y - pivot.y, c.z - pivot.z];
    const length = Math.hypot(...u) * Math.hypot(...v);
    if (!Number.isFinite(length) || length < 1e-6) return [];
    const cosine = u.reduce((dot, value, i) => dot + value * v[i], 0) / length;
    const angle = (Math.acos(Math.max(-1, Math.min(1, cosine))) * 180) / Math.PI;
    return [{ angle, visible, side }];
  });
  return (
    candidates.find((c) => c.side === preferred) ??
    candidates.sort((a, b) => b.visible - a.visible)[0] ??
    null
  );
}

export type RepEstimate = {
  reps: number;
  phase: "waiting" | "ready" | "bent";
  stableFrames: number;
  extendedThreshold?: number;
  candidate?: number;
};

export const initialRepEstimate: RepEstimate = { reps: 0, phase: "waiting", stableFrames: 0 };

export function trackRep(move: CoachedMove, value: RepEstimate, angle: number | null): RepEstimate {
  if (angle === null || !Number.isFinite(angle)) {
    return { reps: value.reps, phase: "waiting", stableFrames: 0 };
  }
  // A projected straight limb can fall just below the usual 155° threshold.
  // Accept the lower band only after a longer hold. Shift the bend threshold
  // with it to retain at least the original excursion in either exercise.
  const bending = value.phase === "ready";
  const near = !bending && angle >= 150 && angle < 155;
  const cutoff = value.extendedThreshold ?? 155;
  const atTarget = bending
    ? angle <= cutoff - (move === "curl" ? 55 : 15)
    : angle >= (value.phase === "waiting" ? 150 : cutoff);
  if (!atTarget) return { ...value, stableFrames: 0, candidate: undefined };

  const sameHold = near
    ? value.candidate !== undefined && Math.abs(angle - value.candidate) <= 3
    : value.candidate === undefined;
  const stableFrames = sameHold ? value.stableFrames + 1 : 1;
  if (stableFrames < (near ? 3 : 2)) {
    return {
      ...value,
      stableFrames,
      candidate: near ? (sameHold ? value.candidate : angle) : undefined,
    };
  }
  return {
    reps: value.reps + Number(value.phase === "bent"),
    phase: bending ? "bent" : "ready",
    extendedThreshold: value.extendedThreshold ?? (near ? 150 : 155),
    stableFrames: 0,
  };
}

// Combine camera framing with the model's depth estimate. Never carry a half
// rep across a change of lens, orientation, limb, subject count or lost video.
export function createPoseTracker(move: CoachedMove) {
  let current = initialRepEstimate;
  let side: number | undefined;
  let size = "";
  let samples: number[] = [];
  let baseline: number | undefined;
  function reset() {
    side = baseline = undefined;
    samples = [];
    current = trackRep(move, current, null);
    return { ...current, visible: false };
  }

  function frame(
    result: { landmarks: readonly Joint[][]; worldLandmarks: readonly Joint[][] },
    width: number,
    height: number
  ) {
    const { landmarks, worldLandmarks } = result;
    if (
      landmarks.length !== 1 ||
      worldLandmarks.length !== 1 ||
      !(width > 0 && height > 0) ||
      !Number.isFinite(width / height)
    )
      return reset();
    const resolution = width + "x" + height;
    if (resolution !== size) reset();
    size = resolution;
    const bend = visibleBend(move, worldLandmarks[0], side);
    if (!bend) return reset();
    if (side !== undefined && side !== bend.side) reset();
    side = bend.side;
    const image = landmarks[0];
    const limb = jointGroups[move][side].map((i) => image[i]);
    if (
      limb.some(
        (p) =>
          !p ||
          !(p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98 && (p.visibility ?? 0) >= 0.65)
      )
    )
      return reset();
    const projected = visibleBend(
      move,
      image.map((p) => ({ ...p, x: (p.x * width) / height, z: 0 })),
      side
    );
    if (!projected || projected.side !== side) return reset();

    if (move === "curl") {
      current = trackRep(move, current, bend.angle);
    } else {
      // Anchor a squat to a stable, upright leg. Depth bias is only tolerated
      // when the image independently shows extension. Require real travel in
      // both projections and a return to the same baseline before counting.
      const [hip, knee, ankle] = limb;
      const extended =
        projected.angle >= 165 &&
        knee.y - hip.y > 0.06 &&
        ankle.y - knee.y > 0.06 &&
        (Math.abs(ankle.x - hip.x) * width) / height < (ankle.y - hip.y) * 0.55;
      if (baseline === undefined) {
        if (!extended || bend.angle < 143 || Math.min(bend.visible, projected.visible) < 0.85) {
          samples = [];
          return { ...current, visible: true };
        }
        if (samples.some((x) => Math.abs(x - bend.angle) > 4)) samples = [];
        samples.push(bend.angle);
        if (samples.length === 3) {
          baseline = samples.sort((a, b) => a - b)[1];
          current = { ...current, phase: "ready" };
        }
      } else {
        const returning = current.phase === "bent";
        const target = returning
          ? extended && bend.angle >= baseline - 4
          : projected.angle <= 150 && bend.angle <= Math.min(140, baseline - 22);
        const stableFrames = target ? current.stableFrames + 1 : 0;
        current =
          stableFrames < (returning ? 3 : 2)
            ? { ...current, stableFrames }
            : {
                phase: returning ? "ready" : "bent",
                stableFrames: 0,
                reps: current.reps + Number(returning),
              };
      }
    }
    return { ...current, visible: true };
  }
  return { frame, reset };
}
