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
    points[13].visibility = 1;
    points[15].x = Infinity;
    expect(trackedBend("curl", points)).toBeNull();
    points[15].x = 1;
    points[13].visibility = 0.2;
    expect(trackedBend("curl", points)).toBeNull();
  });

  it("counts a full stable cycle once and ignores incomplete tracking", () => {
    const samples = [170, 170, 130, 130, 172, 172, 172, 172, 130, 130, null, 170, 170];
    const result = samples.reduce(
      (state, angle) => trackRep("mini", state, angle),
      initialRepEstimate
    );
    expect(result).toMatchObject({ reps: 1, phase: "ready" });
  });

  it("requires a longer hold near extension and keeps a full excursion", () => {
    const count = (samples: (number | null)[], move: "mini" | "curl" = "mini") =>
      samples.reduce<ReturnType<typeof trackRep>>(
        (v, a) => trackRep(move, v, a),
        initialRepEstimate
      ).reps;
    expect(count([154, 154, 154, 130, 130, 154, 154, 154])).toBe(1);
    expect(count([154, 154, 130, 130, 154, 154, 154])).toBe(0);
    expect(count([151, 151, 151, 140, 140, 151, 151, 151])).toBe(0);
    expect(count([154, 154, 154, 94, 94, 154, 154, 154], "curl")).toBe(1);
    expect(count([154, 154, 154, 97, 97, 154, 154, 154], "curl")).toBe(0);
    expect(count([154, 154, 154, 130, 130, null, 154, 154, 154])).toBe(0);
    expect(count([150, 154, 150, 154, 130, 130, 154, 154, 154])).toBe(0);
    expect(count([149, 149, 149, 120, 120, 149, 149, 149])).toBe(0);
  });
});
