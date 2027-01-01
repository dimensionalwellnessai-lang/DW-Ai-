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
