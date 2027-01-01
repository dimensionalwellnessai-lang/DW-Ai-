// Run from the repository root with node --import tsx. Uses no camera, network or downloaded code.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { chromium } from "playwright";
import { visibleBend, initialRepEstimate, trackRep } from "../client/src/lib/local-pose.ts";
const model = readFileSync(process.env.DWAI_POSE_MODEL_PATH);
assert.equal(model.byteLength, 5777746);
assert.equal(
  createHash("sha256").update(model).digest("hex"),
  "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a"
);
const browser = await chromium.launch({
  executablePath: process.env.DWAI_CHROMIUM_PATH,
  args: [
    "--disable-dev-shm-usage",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
const page = await browser.newPage({
  viewport: { width: 480, height: 600 },
  serviceWorkers: "block",
});
const unexpected = [];
await page.route("**/*", (r) => {
  const u = new URL(r.request().url());
  if (u.origin === "https://localhost") {
    if (u.pathname === "/")
      return r.fulfill({
        contentType: "text/html",
        body: '<body style="margin:0"><canvas width=480 height=600></canvas></body>',
      });
    if (u.pathname === "/pose.task")
      return r.fulfill({ body: model, contentType: "application/octet-stream" });
    if (
      /^\/(vision_bundle.mjs|wasm\/vision_wasm_(nosimd_)?internal\.(wasm|js))$/.test(u.pathname)
    ) {
      return r.fulfill({
        path: "node_modules/@mediapipe/tasks-vision" + u.pathname,
        contentType: u.pathname.endsWith(".wasm") ? "application/wasm" : "text/javascript",
      });
    }
  }
  unexpected.push(u.pathname);
  return r.abort();
});
try {
  await page.goto("https://localhost/");
  await page.evaluate(async () => {
    const { FilesetResolver, PoseLandmarker } = await import("/vision_bundle.mjs");
    const files = await FilesetResolver.forVisionTasks("/wasm");
    const bytes = new Uint8Array(await (await fetch("/pose.task")).arrayBuffer());
    window.create = () =>
      PoseLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetBuffer: bytes, delegate: "CPU" },
        runningMode: "VIDEO",
        numPoses: 2,
      });
    // Original articulated synthetic training figure. The labels are set from
    // the joint rotations, before the detector has seen a single pixel.
    const c = document.querySelector("canvas"),
      g = c.getContext("2d");
    const ellipse = (x, y, w, h, ink) => {
      g.beginPath();
      g.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
      g.fillStyle = ink;
      g.fill();
    };
    const limb = (a, b, w, color) => {
      g.lineCap = "round";
      g.lineWidth = w;
      g.strokeStyle = color;
      g.beginPath();
      g.moveTo(...a);
      g.lineTo(...b);
      g.stroke();
    };
    const skin = "#c6805e",
      hair = "#26232a";
    window.infer = async (move, mirror, seq, shifted) => {
      const d = await window.create();
      try {
        return seq.map((k, i) => {
          const curl = move === "curl";
          g.save();
          g.fillStyle = "#e7e5df";
          g.fillRect(0, 0, 480, 600);
          g.fillStyle = "#c5c7c7";
          g.fillRect(0, 512, 480, 88);
          if (shifted) {
            g.translate(36, 46);
            g.scale(0.88, 0.88);
          }
          if (mirror) {
            g.translate(480, 0);
            g.scale(-1, 1);
          }
          const q = curl ? 0 : Math.max(0, k);
          const x = 240 - q * 51,
            y = 303 + q * 27;
          const sx = x + q * 42,
            sy = y - 148 + q * 9;
          ellipse(248, 558, 123, 9, "#afb0b0");
          for (let side of [-1, 1]) {
            const foot = [240 + side * 54, 536],
              knee = [240 + side * 45 + q * 32, 423 + q * 5],
              hip = [x + side * 24, y];
            limb(hip, knee, 47, "#23304b");
            limb(knee, foot, 33, "#243754");
            limb([foot[0], 544], [foot[0] + side * 10 + 11, 550], 22, hair);
            limb([foot[0] - 5, 555], [foot[0] + side * 10 + 18, 558], 6, "#fafafa");
          }
          limb([sx, sy], [x, y], 92, "#157b8d");
          limb([sx, sy - 42], [sx, sy], 34, skin);
          ellipse(sx, sy - 62, 36, 44, skin);
          ellipse(sx, sy - 86, 36, 22, hair);
          for (let j of [-1, 1]) ellipse(sx + j * 13, sy - 60, 3, 3, hair);
          limb([sx - 7, sy - 43], [sx + 7, sy - 43], 3, "#813c31");
          for (let side of [-1, 1]) {
            const a = [sx + side * 51, sy],
              b = [sx + side * 74, sy + 96];
            const rad = curl ? 0.18 + 2.12 * Math.max(0, k) : 0.49;
            const wrist = [b[0] + side * 87 * Math.sin(rad), b[1] + 87 * Math.cos(rad)];
            limb(a, b, 31, skin);
            limb(a, [sx + side * 61, sy + 43], 42, "#147586");
            limb(b, wrist, 25, skin);
            ellipse(...wrist, 15, 18, skin);
          }
          if (k < 0) {
            g.resetTransform();
            g.fillStyle = "#e7e5df";
            g.fillRect(0, 0, 480, 600);
          }
          g.restore();
          const poses = d.detectForVideo(c, 160 * i + 20).worldLandmarks;
          return poses.length === 1 ? poses[0] : [];
        });
      } finally {
        d.close();
      }
    };
  });
  const shifted = process.env.DWAI_POSE_SHIFTED === "1";
  for (const move of ["curl", "mini"])
    for (const mirror of [false, true]) {
      const hold = (n) => [n, n, n, n];
      const up = [0.2, 0.4, 0.6, 0.8, ...hold(1)],
        back = [0.8, 0.6, 0.4, 0.2, ...hold(0)];
      const samples = [...hold(0), ...up, ...back, ...up, ...back, ...up, ...hold(-1), ...back];
      const frames = await page.evaluate(
        (args) => window.infer(...args),
        [move, mirror, samples, shifted]
      );
      let side,
        state = initialRepEstimate,
        tracked = 0;
      const results = [];
      const angles = [];
      for (const [i, points] of frames.entries()) {
        const b = visibleBend(move, points, side);
        if (side !== undefined && side !== b?.side) state = trackRep(move, state, null);
        side = b?.side;
        state = trackRep(move, state, b?.angle ?? null);
        if (b) tracked++;
        angles.push(b ? Math.round(b.angle) : "-");
        if ([19, 35, 55].includes(i)) results.push(state.reps);
        if (samples[i] === -1) assert.equal(b, null);
      }
      console.log(
        move,
        mirror ? "reflected" : "normal",
        JSON.stringify({ tracked, frames: frames.length, expected: [1, 2, 2], results }),
        angles.join(",")
      );
      if (process.env.DWAI_POSE_EVIDENCE)
        await page.screenshot({
          path: process.env.DWAI_POSE_EVIDENCE + "/" + move + "-" + mirror + ".png",
        });
      assert.equal(results[1], results[2], "No extra rep across an occlusion");
      if (JSON.stringify(results) !== JSON.stringify([1, 2, 2])) {
        console.error("Missed a labeled movement", move, { mirror, shifted });
        process.exitCode = 1;
      }
    }
  assert.deepEqual(unexpected, []);
} finally {
  await browser.close();
}
