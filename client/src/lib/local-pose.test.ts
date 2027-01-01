import { describe, expect, it } from "vitest";
import { initialRepEstimate, trackedBend, trackRep } from "./local-pose";

describe("on-device rep estimates", () => {
  it("estimates elbow bend from a visible side and rejects obscured joints", () => {
    const points = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
    points[11] = { x: 0, y: -1, z: 0, visibility: 0.9 };
    points[13] = { x: 0, y: 0, z: 0, visibility: 0.9 };
    points[15] = { x: 1, y: 0, z: 0, visibility: 0.9 };
    expect(trackedBend("curl", points)).toBe(90);
    points[13].visibility = NaN;
    expect(trackedBend("curl", points)).toBeNull();
    points[13].visibility = 1; points[15].x = Infinity;
    expect(trackedBend("curl", points)).toBeNull();
    points[15].x = 1;
    points[13].visibility = 0.2;
    expect(trackedBend("curl", points)).toBeNull();
  });

  it("counts a full stable cycle once and ignores incomplete tracking", () => {
    const samples = [170, 170, 130, 130, 172, 172, 172, 172, 130, 130, null, 170, 170];
    const result = samples.reduce((state, angle) => trackRep("mini", state, angle), initialRepEstimate);
    expect(result).toMatchObject({ reps: 1, phase: "ready" });
  });
});
