// Compiled DWAI browser acceptance. Never point this script at a shared server.
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
const origin = new URL(process.env.DWAI_HTTP_ORIGIN ?? "http://localhost:55470");
const database = new URL(process.env.DATABASE_URL ?? "postgres://invalid");
if (
  process.env.DWAI_DISPOSABLE_DB !== "YES" ||
  origin.protocol !== "http:" ||
  !["localhost", "127.0.0.1"].includes(origin.hostname) ||
  !["localhost", "127.0.0.1"].includes(database.hostname) ||
  database.username !== "dwai_test" ||
  !/^\/dwai_[a-z0-9_]+$/.test(database.pathname)
)
  throw Error("Refusing non-disposable environment");
const baseURL = origin.origin,
  errors = [];
const out = process.env.DWAI_LAKE_SCREEN_DIR;
if (out) await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.DWAI_CHROMIUM_PATH || undefined,
  args: [
    "--disable-dev-shm-usage",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
const settings = {
  baseURL,
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  serviceWorkers: "block",
  extraHTTPHeaders: { "x-forwarded-proto": "https" },
};
const context = await browser.newContext(settings);
const page = await context.newPage();
const mail = "dwai-" + crypto.randomUUID() + "@example.test";
const localOnly = (route) =>
  new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort();

const button = (name) => page.getByRole("button", { name, exact: true });
const test = (id) => page.getByTestId(id);
const text = (t) => page.getByText(t, { exact: true }).first();
async function snapshot(name) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
  if (out)
    await page.screenshot({
      path: join(out, name + ".png"),
      animations: "disabled",
      caret: "hide",
    });
}
const skip = async () => {
  await page.waitForURL(/voice-onboarding/);
  await test("value-preview-skip").or(test("button-skip-onboarding")).first().click();
};
// Optional production-build test: a generated camera stream, real model, real
// WebAssembly and the actual session controls. No landmark or model mocks.
import { installPoseFixture } from "./pose-figure.mjs";
import { createHash } from "node:crypto";
const modelPath = "/assets/dwai-pose-0.10.32/pose.task";
const requests = [];
const uploads = [];
try {
  page.setDefaultTimeout(14000);
  await context.route(/^https?:/, localOnly);
  page.on("pageerror", () => errors.push("pageerror"));
  page.on("request", (req) => {
    const u = new URL(req.url());
    if (u.pathname === modelPath || /vision_wasm.*\.wasm$/.test(u.pathname))
      requests.push(u.pathname);
    if (
      u.hostname === "storage.googleapis.com" ||
      (req.method() === "POST" &&
        (/^\/api\/(workout-sessions|visual-reading|chat|transcribe|tts|realtime)/.test(
          u.pathname
        ) ||
          /^(image|video|multipart)\//.test(req.headers()["content-type"] ?? "")))
    )
      uploads.push("unexpected request");
  });
  await page.addInitScript(installPoseFixture);
  await page.addInitScript(() => {
    window.testTracks = [];
    window.depth = 0;
    navigator.mediaDevices.getUserMedia = async ({ video }) => {
      if (!video) throw Error("camera only");
      const canvas = document.createElement("canvas");
      canvas.width = 480;
      canvas.height = 600;
      const stream = canvas.captureStream(12);
      const track = stream.getVideoTracks()[0];
      const facingMode = video.facingMode?.exact || video.facingMode?.ideal || "user";
      track.getSettings = () => ({ facingMode });
      window.testTracks.push(track);
      const timer = setInterval(() => {
        if (track.readyState !== "live") return clearInterval(timer);
        window.renderTestPose(
          canvas,
          "mini",
          false,
          window.depth,
          0,
          window.offset ? { scale: 0.9, x: 50, y: 35 } : {}
        );
      }, 80);
      return stream;
    };
  });
  await page.goto("/");
  await test("checkbox-first-time-terms").click();
  await test("button-accept-terms").click();
  await skip();
  await test("input-talk-message").waitFor();
  await page.goto("/login");
  await test("tab-register").click();
  await test("input-register-email").fill(mail);
  for (const field of ["password", "confirm"])
    await test("input-register-" + field).fill("SyntheticOnlyPassw0rd!");
  await test("checkbox-terms").click();
  await test("button-register").click();
  await skip();
  await page.waitForURL(/(command-center|talk)/);
  await page.goto("/wellness/workouts?short=1");
  await button("Start with DW").click();
  const modelResponse = page.waitForResponse((r) => new URL(r.url()).pathname === modelPath);
  await button("Camera coaching").click();
  const actual = await modelResponse;
  assert.equal(actual.status(), 200);
  assert.equal(
    createHash("sha256")
      .update(await actual.body())
      .digest("hex"),
    "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a"
  );
  const ready = () => text("Move at your own pace.").waitFor();
  const estimate = (n) => page.getByText(new RegExp("^Estimated reps " + n + "$")).waitFor();
  const pose = async (...depths) => {
    for (const depth of depths) {
      await page.evaluate((d) => {
        window.depth = d;
      }, depth);
      await page.waitForTimeout(225);
    }
  };
  const bend = async () => {
    await pose(0.2, 0.4, 0.6, 0.8, 1);
    await text("Return to your starting position when comfortable.").waitFor();
  };
  const up = async () => {
    await pose(0.8, 0.6, 0.4, 0.2, 0);
    await ready();
  };
  const tracks = () => page.evaluate(() => window.testTracks.map((t) => t.readyState));
  await ready();
  await estimate(0);
  assert.ok(requests.some((p) => p.endsWith(".wasm")));
  // Check where the actual screen settles. No scroll from the test harness.
  const visibleCue = async () => {
    const geometry = await page.evaluate(() => {
      const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
      const cue = [...document.querySelectorAll("p")].find((p) =>
        p.textContent.startsWith("Estimated reps")
      );
      return [
        rect(".dw-bar").bottom,
        rect("video").top,
        cue.getBoundingClientRect().bottom,
        rect(".dw-dock").top,
      ];
    });
    assert.ok(
      geometry[1] >= geometry[0] - 1 && geometry[2] <= geometry[3],
      "Coach covered: " + geometry.join(", ")
    );
  };
  await visibleCue();
  await snapshot("01-ready");
  await bend();
  await snapshot("02-turn");
  await up();
  await estimate(1);
  await visibleCue();
  await snapshot("03-estimate");
  await bend();
  await pose(-1);
  await page.getByText(/Step back until/).waitFor();
  await pose(0);
  await ready();
  await estimate(1);
  await expect(button("Log set")).toBeDisabled();
  await expect(page.getByLabel("Reps completed")).toHaveValue("");
  assert.deepEqual(uploads, []);
  console.log(
    "PASS real model in Workout via generated video, one full rep, no count over an interruption and no auto-log"
  );
  await page.evaluate(() => (window.offset = true));
  await button("Flip").click();
  await page.getByText(/Rear camera · Preview/).waitFor();
  await ready();
  await estimate(0);
  assert.deepEqual(await tracks(), ["ended", "live"]);
  await bend();
  await up();
  await estimate(1);
  await bend();
  await up();
  await estimate(2);
  await visibleCue();
  await snapshot("04-rear");
  assert.deepEqual(uploads, []);
  await page.getByLabel("Reps completed").fill("1");
  await button("Log set").click();
  await estimate(0);
  await expect(page.getByRole("button", { name: /Rest .*Skip/ })).toBeVisible();
  await expect(page.getByLabel("Reps completed")).toHaveValue("");
  await text("Supported mini squat · 1 rep").waitFor();
  await snapshot("05-confirm");
  assert.deepEqual(await tracks(), ["ended", "live"]);
  await button("Close camera").click();
  await expect.poll(tracks).toEqual(["ended", "ended"]);
  await page.setViewportSize({ width: 320, height: 568 });
  await button("Camera coaching").click();
  await ready();
  await estimate(0);
  await visibleCue();
  await snapshot("06-small");
  await button("Close camera").click();
  await expect.poll(tracks).toEqual(["ended", "ended", "ended"]);
  assert.deepEqual(uploads, []);
  assert.deepEqual(errors, []);
  console.log(
    "PASS switched to offset rear stream, estimated two reps, manual correction, estimate reset and camera release. No session completion or image upload"
  );
} catch (e) {
  console.error(e.name, String(e.message).slice(0, 210), requests, errors, uploads);
  if (
    (await test("button-accept-terms").count()) === 0 &&
    new URL(page.url()).pathname.startsWith("/wellness")
  ) {
    console.error((await page.locator("body").innerText()).slice(-720));
    await snapshot("issue");
  }
  process.exitCode = 1;
} finally {
  await browser.close();
}
