// Run from the repository root with node --import tsx. Uses no camera, network or downloaded code.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { chromium } from "playwright";
import { createPoseTracker } from "../client/src/lib/local-pose.ts";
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
    window.infer = async (move, mirror, seq, options) => {
      const d = await window.create();
      try {
        return seq.map((k, i) => {
          const curl = move === "curl";
          g.save();
          g.fillStyle = "#e7e5df";
          g.fillRect(0, 0, 480, 600);
          g.fillStyle = "#c5c7c7";
          g.fillRect(0, 512, 480, 88);
          const figure = () => {
            if (mirror) {
              g.translate(480, 0);
              g.scale(-1, 1);
            }
            const q = curl ? 0 : Math.max(0, k);
            const x = 240 - q * 51,
              y = 303 + q * 27;
            const sx = x + q * (42 + (options.lean || 0)),
              sy = y - 148 + q * 9;
            ellipse(248, 558, 123, 9, "#afb0b0");
            for (let side of [-1, 1]) {
              const foot = [240 + side * (54 + (options.stance || 0)), 536],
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
              const wrist = [
                b[0] + side * (87 + (options.arm || 0)) * Math.sin(rad),
                b[1] + 87 * Math.cos(rad),
              ];
              limb(a, b, 31, skin);
              limb(a, [sx + side * 61, sy + 43], 42, "#147586");
              limb(b, wrist, 25, skin);
              ellipse(...wrist, 15, 18, skin);
            }
          };
          if (options.pair) {
            for (const pos of [0, 240]) {
              g.save();
              g.translate(pos - 10, 120);
              g.scale(0.54, 0.63);
              figure();
              g.restore();
            }
          } else {
            g.translate((options.x || 0) + (options.jitter ? Math.sin(i) * 10 : 0), options.y || 0);
            g.scale(options.scale || 1, options.scale || 1);
            figure();
          }
          if (options.cover && i >= 9 && i <= 12) {
            g.resetTransform();
            g.fillStyle = "#999";
            g.fillRect(0, 315, 480, 285);
          }
          if (k < 0) {
            g.resetTransform();
            g.fillStyle = "#e7e5df";
            g.fillRect(0, 0, 480, 600);
          }
          g.restore();
          const { landmarks, worldLandmarks } = d.detectForVideo(c, 160 * i + 20);
          return { landmarks, worldLandmarks };
        });
      } finally {
        d.close();
      }
    };
  });
  const held = process.env.DWAI_POSE_HELD === "1";
  const variants = held || process.env.DWAI_POSE_VARIANTS === "1";
  const shifted = process.env.DWAI_POSE_SHIFTED === "1";
  const hold = (n, len = 4) => Array(len).fill(n);
  const up = [0.2, 0.4, 0.6, 0.8, ...hold(1)],
    back = [0.8, 0.6, 0.4, 0.2, ...hold(0)];
  const standard = [...hold(0), ...up, ...back, ...up, ...back, ...up, ...hold(-1), ...back];
  const sweep = [...hold(0, 5), 0.18, 0.38, 0.63, 0.86, ...hold(1, 3), 0.62, 0.35, ...hold(0, 5)];
  const still = hold(0, 15);
  const slow = [
    ...hold(0, 6),
    0.1,
    0.23,
    0.36,
    0.54,
    0.67,
    0.8,
    0.93,
    ...hold(1, 5),
    0.82,
    0.61,
    0.45,
    0.26,
    0.12,
    ...hold(0, 6),
  ];
  const quick = [...hold(0), 0.32, 0.71, 1, 1, 1, 0.63, 0.31, ...hold(0)];
  const jobs = held
    ? [
        ["offset-tall", "mini", false, slow, { scale: 0.96, y: 5, x: -21, stance: 4, lean: -6 }, 1],
        [
          "offset-short",
          "mini",
          true,
          quick,
          { scale: 0.75, y: 88, x: 97, stance: -4, lean: 3 },
          1,
        ],
        ["offset-mirror", "mini", true, slow, { scale: 0.85, y: 47, x: 4, stance: 1 }, 1],
        ["offset-fast", "mini", false, quick, { scale: 0.91, y: 32, x: 39, stance: -1 }, 1],
        ["long-arms", "curl", false, slow, { scale: 0.78, x: 41, y: 79, arm: 9 }, 1],
        ["short-arms", "curl", true, quick, { scale: 0.86, x: 62, y: 44, arm: -9 }, 1],
        ["half-depth", "mini", true, slow.map((n) => n * 0.3), { scale: 0.83, x: 55, y: 58 }, 0],
        ["moving-camera", "mini", true, still, { scale: 0.78, x: 87, y: 69, jitter: true }, 0],
        ["blocked", "mini", false, quick, { scale: 0.89, x: 46, y: 30, cover: true }, 0],
        ["other-person", "curl", true, slow, { pair: true, arm: 4 }, 0],
        ["no-person", "mini", true, hold(-1, 10), {}, 0],
      ]
    : variants
      ? [
          ["narrow-left", "mini", false, sweep, { scale: 0.79, x: 12, y: 78, stance: 6 }, 1],
          ["narrow-right", "mini", true, sweep, { scale: 0.79, x: 84, y: 78, stance: 6 }, 1],
          ["lean", "mini", false, sweep, { scale: 0.95, x: 18, y: 21, lean: 5, stance: -3 }, 1],
          ["wide", "mini", true, sweep, { scale: 0.9, x: 24, y: 32, stance: 9, lean: -4 }, 1],
          ["curl-slow", "curl", false, sweep, { scale: 0.82, x: 38, y: 69, arm: 6 }, 1],
          ["curl-mirror", "curl", true, sweep, { scale: 0.93, x: 18, y: 21, arm: -3 }, 1],
          ["idle", "mini", true, still, { scale: 0.9, x: 51, y: 30 }, 0],
          ["sway", "mini", false, still, { jitter: true }, 0],
          ["two", "mini", false, sweep, { pair: true }, 0],
          ["obstructed", "mini", true, sweep, { cover: true }, 0],
          ["cropped", "mini", false, sweep, { scale: 1.15, x: -36, y: 15 }, 0],
          ["partial", "curl", false, sweep.map((n) => n * 0.35), {}, 0],
        ]
      : ["curl", "mini"].flatMap((move) =>
          [false, true].map((mirror) => [
            move + "-" + mirror,
            move,
            mirror,
            standard,
            shifted ? { scale: 0.88, x: 36, y: 46 } : {},
            2,
          ])
        );
  for (const [name, move, mirror, seq, options, expected] of jobs) {
    const frames = await page.evaluate(
      (args) => window.infer(...args),
      [move, mirror, seq, options]
    );
    if (process.env.DWAI_POSE_EVIDENCE)
      writeFileSync(
        process.env.DWAI_POSE_EVIDENCE + "/" + name + ".json",
        JSON.stringify({ move, seq, expected, frames })
      );
    let tracked = 0;
    const counts = [];
    const tracker = createPoseTracker(move);
    let state = tracker.reset();
    for (const [i, result] of frames.entries()) {
      state = tracker.frame(result, 480, 600);
      if (state.visible) tracked++;
      if (!variants && [19, 35, 55].includes(i)) counts.push(state.reps);
    }
    console.log(
      name,
      JSON.stringify({ expected, count: state.reps, tracked, frames: frames.length, counts })
    );
    if (state.reps !== expected || (!variants && String(counts) !== "1,2,2")) process.exitCode = 1;
  }
  assert.deepEqual(unexpected, []);
} finally {
  await browser.close();
}
