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
  args: ["--disable-dev-shm-usage", "--disable-gpu"],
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
const search = () => button("Search DWAI").click();
async function find(name, label) {
  await search();
  await page.getByRole("searchbox").first().fill(name);
  const link = page.getByRole("link", { name: label, exact: true });
  await link.click();
}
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
const fits = async (selector) => {
  const bad = await page.locator(selector).evaluateAll((els) =>
    els
      .filter((el) => {
        const b = el.getBoundingClientRect();
        return (
          b.width &&
          (b.left < -1 || b.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1)
        );
      })
      .map((el) => el.getAttribute("data-testid") || el.className)
  );
  assert.deepEqual(bad, []);
};
const skip = async () => {
  await page.waitForURL(/voice-onboarding/);
  await test("value-preview-skip").or(test("button-skip-onboarding")).first().click();
};
let stage = "visitor entry";
try {
  page.setDefaultTimeout(10000);
  page.on("pageerror", (e) => errors.push(e.message));
  await context.route(/^https?:/, localOnly);
  await context.route(
    /\/api\/(?:chat\/smart|routines\/generate-steps|visual-reading|onboarding\/extract)/,
    (route) => route.abort()
  );
  await page.addInitScript(() => {
    if (navigator.mediaDevices)
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException("Synthetic permission denial", "NotAllowedError");
      };
  });
  const sends = [];
  page.on("request", (req) => {
    const path = new URL(req.url()).pathname;
    if (
      req.method() === "POST" &&
      /^\/api\/(chat\/(smart|command)|visual-reading|meal-logs|workout-sessions|conversations)/.test(
        path
      )
    )
      sends.push(path);
  });
  await page.goto("/");
  await test("checkbox-first-time-terms").waitFor();
  await snapshot("terms");
  await test("checkbox-first-time-terms").click();
  await test("button-accept-terms").click();

  await skip();
  await test("input-talk-message").waitFor();
  const link = (name) => page.getByRole("link", { name, exact: true });
  const get = (path) =>
    page.evaluate(async (p) => {
      const r = await fetch(p);
      if (!r.ok) throw Error(p + ": " + r.status);
      return r.json();
    }, path);
  const login = async (email, register = false) => {
    await page.goto("/login");
    if (register) await test("tab-register").click();
    const prefix = register ? "register" : "login";
    await test("input-" + prefix + "-email").fill(email);
    await test("input-" + prefix + "-password").fill("SyntheticOnlyPassw0rd!");
    if (register) {
      await test("input-register-confirm").fill("SyntheticOnlyPassw0rd!");
      await test("checkbox-terms").click();
    }
    await test("button-" + prefix).click();
    if (register) await skip();
    await page.waitForURL(/(command-center|talk)/);
    await page.goto("/talk");
    await test("input-talk-message").waitFor();
  };

  await login(mail, true);
  const dialog = page.getByRole("dialog");
  const go = async (path) => {
    stage = path;
    await page.goto(path);
    await page.locator("main#main-content").waitFor();
    await page.waitForTimeout(420);
  };
  stage = "local voice";
  await go("/command-center");
  await button("Speak with DW").click();
  await expect(test("voice-unavailable")).toBeVisible();
  await snapshot("voice-local");
  await button("Continue typing").click();
  await expect(test("input-talk-message")).toBeFocused();
  const localStatus = await page.evaluate(async () => {
    const token = await (await fetch("/api/csrf-token")).json();
    return Promise.all(
      ["realtime/session", "realtime/pick-mode", "tts", "transcribe"].map(
        async (p) =>
          (
            await fetch("/api/" + p, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-CSRF-Token": token.csrfToken ?? token.token,
              },
              body: "{}",
            })
          ).status
      )
    );
  });
  assert.deepEqual(localStatus, [503, 503, 503, 503]);
  console.log("PASS local-only voice refuses provider routes and returns to typing");
  await page.addInitScript(() => {
    const tracks = (window.testTracks = []);
    window.inputs = [];
    window.denied = false;
    const avail = navigator.mediaDevices;
    const caps = avail.getSupportedConstraints.bind(avail);
    avail.getSupportedConstraints = () => ({ ...caps(), facingMode: true });
    avail.getUserMedia = async (constraints) => {
      window.inputs.push(constraints);
      if (window.denied) throw new DOMException("Synthetic", "NotAllowedError");
      if (constraints.audio) {
        const ctx = new AudioContext();
        window.testCtx = ctx;
        const tap = ctx.createMediaStreamDestination();
        const stream = tap.stream;
        tracks.push(...stream.getTracks());
        return stream;
      }
      const lens = constraints.video.facingMode;
      if (lens.exact && window.onlyOne) throw new DOMException("Missing", "NotFoundError");
      const camera = document.createElement("canvas");
      camera.width = 480;
      camera.height = 340;
      const draw = camera.getContext("2d");
      const stream = camera.captureStream(10);
      const track = stream.getVideoTracks()[0];
      tracks.push(track);
      track.getSettings = () => ({ facingMode: lens.exact || lens.ideal });
      let f = 0;
      const timer = setInterval(() => {
        if (track.readyState === "ended") return clearInterval(timer);
        draw.fillStyle = "#0b3c45";
        draw.fillRect(0, 0, 480, 340);
        draw.fillStyle = "#afefcf";
        draw.fillRect(40 + (f++ % 150), 125, 70, 4);
        draw.font = "22px sans-serif";
        draw.fillText("Synthetic test frame", 110, 195);
      }, 90);
      return stream;
    };
    const Native = window.RTCPeerConnection;
    // Real SDP offer/answer. This sandbox exposes no ICE candidates, so simulate channel events only.
    window.RTCPeerConnection = class extends Native {
      constructor() {
        super({ iceServers: [] });
      }
      createDataChannel(label) {
        super.createDataChannel(label);
        const chan = (this.fixture = {
          readyState: "connecting",
          send: (raw) => {
            window.greeting = JSON.parse(raw);
          },
          close: () => {
            chan.readyState = "closed";
          },
        });
        window.peerChannel = {
          send: (data) => chan.onmessage?.({ data }),
          close: () => chan.onclose?.(),
        };
        return chan;
      }
      async setRemoteDescription(answer) {
        await super.setRemoteDescription(answer);
        this.fixture.readyState = "open";
        this.fixture.onopen?.();
      }
    };
    const direct = window.fetch.bind(window);
    window.fetch = async (input, opts) => {
      if (String(input) !== "https://api.openai.com/v1/realtime/calls") return direct(input, opts);
      window.calls = (window.calls || 0) + 1;
      if (new Headers(opts.headers).get("Authorization") !== "Bearer ephemeral-loopback")
        throw Error("Unexpected authorization");
      const peer = (window.loop = new Native({ iceServers: [] }));
      await peer.setRemoteDescription({ type: "offer", sdp: opts.body });
      await peer.setLocalDescription(await peer.createAnswer());
      return new Response(peer.localDescription.sdp, {
        headers: { "Content-Type": "application/sdp" },
      });
    };
  });
  const tracks = () => page.evaluate(() => window.testTracks.map((t) => t.readyState));
  const released = () =>
    expect.poll(async () => (await tracks()).filter((t) => t === "live").length).toBe(0);
  stage = "camera";
  const modelRequests = [];
  page.on("request", r => {
    if (new URL(r.url()).hostname === "storage.googleapis.com") modelRequests.push(r.url());
  });
  await go("/wellness/workouts?short=1");
  await button("Start with DW").click();
  await button("Camera coaching").click();
  await expect(page.locator("video").first()).toBeVisible();
  await page.getByText(/Front camera · Preview/).waitFor();
  await page.getByText(/Camera coaching is unavailable/).waitFor();
  await expect(button("Download motion model from Google")).toBeVisible();
  await button("Retry coaching").click();
  await page.getByText(/Camera coaching is unavailable/).waitFor();
  await page.locator("video").first().scrollIntoViewIfNeeded();
  const mirrored = () => page.locator("video").first().evaluate(
    v => getComputedStyle(v).transform.startsWith("matrix(-1")
  );
  assert.equal(await mirrored(), true);
  await snapshot("mirror");
  await button("Flip").click();
  await page.getByText(/Rear camera · Preview/).waitFor();
  assert.equal(await mirrored(), false);
  const portrait = page.viewportSize();
  await page.setViewportSize({width:844,height:390});
  await expect(page.locator("video").first()).toBeVisible();
  assert.equal(await mirrored(), false);
  await page.setViewportSize(portrait);
  assert.deepEqual(await tracks(), ["ended", "live"]);
  await page.evaluate(() => (window.onlyOne = true));
  await button("Flip").click();
  await page.getByText(/Rear camera is active/).waitFor();
  await snapshot("flip");
  await page.evaluate(() => window.testTracks.at(-1).dispatchEvent(new Event("ended")));
  await page.getByText(/camera disconnected/i).waitFor();
  await released();
  await button("Camera coaching").click();
  await page.getByText(/Front camera · Preview/).waitFor();
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await released();
  await button("Camera coaching").click();
  await page.getByText(/Front camera · Preview/).waitFor();
  await page.evaluate(() => window.dispatchEvent(new Event("dwai:interrupt-media")));
  await released();
  assert.deepEqual(modelRequests, []);
  assert.ok(!sends.includes("/api/visual-reading"));
  console.log(
    "PASS real generated camera frames, model unavailable, retry, flip, one lens fallback, disconnect and page exit, no image post"
  );
  stage = "voice controls";
  await page.evaluate(() => {
    window.SpeechRecognition = class {
      processLocally = false;
      start() {
        window.listener = this;
      }
      abort() {
        window.listener = null;
      }
    };
    window.simulate = (text) =>
      window.listener.onresult({
        resultIndex: 0,
        results: [{ isFinal: true, 0: { transcript: text } }],
      });
  });
  await button("Enable voice commands").click();
  await page.waitForFunction(() => window.listener?.processLocally === true);
  await page.evaluate(() => window.simulate("Start timer"));
  await expect(page.getByRole("button", { name: /^Start timer/ })).toBeVisible();
  await page.evaluate(() => window.simulate("DW, start timer"));
  await expect(page.getByRole("button", { name: /^Pause ·/ })).toBeVisible();
  await button("Camera coaching").click();
  await page.getByText(/Front camera · Preview/).waitFor();
  await page.evaluate(() => window.simulate("DW, this is bothering my knee"));
  await page.getByText("Movement paused", { exact: true }).first().waitFor();
  await released();
  await page.waitForFunction(() => window.listener === null);
  await expect(page.getByText(/No new set was added/)).toBeVisible();
  await snapshot("pause");
  await button("Review my session").click();
  await expect(button("Enable voice commands")).toBeVisible();
  await expect(button("Camera coaching")).toBeVisible();
  assert.ok(!sends.includes("/api/visual-reading"));
  console.log(
    "PASS simulated on-device command events, ignored unaddressed speech, start timer, discomfort stop, both inputs off on return"
  );
  stage = "voice fixture";
  let sessions = [],
    dictations = 0;
  await page.route("**/api/ai/status", (r) =>
    r.fulfill({ json: { conversationLocalOnly: false } })
  );
  await page.route("**/api/realtime/session", (r) => {
    sessions.push(r.request().postDataJSON());
    return sessions.length === 1
      ? r.fulfill({ status: 503, json: {} })
      : r.fulfill({ json: { clientSecret: "ephemeral-loopback" } });
  });
  await page.route("**/api/realtime/pick-mode", (r) => r.fulfill({ json: { applied: false } }));
  await page.route("**/api/transcribe", (r) => {
    dictations++;
    return r.fulfill({ json: { text: "One example phrase" } });
  });
  await go("/talk?voice=1");
  await button("Start voice").waitFor();
  assert.equal(sessions.length, 0);
  assert.deepEqual(await tracks(), []);
  for (const width of [320,360,375,390,414,430,768]) {
    await page.setViewportSize({width,height:width===320 ? 568 : 844});
    const box=await test("voice-conversation").evaluate(el=>{
      const sheet=el.querySelector(".dw-voice-sheet");
      return [el.scrollWidth<=el.clientWidth, sheet.clientWidth===el.clientWidth,
        getComputedStyle(sheet,"::before").backgroundSize.includes("cover"),
        [...el.querySelectorAll("button")].every(b=>b.offsetHeight>=44 && b.offsetWidth>=44)];
    });
    assert.deepEqual(box,[true,true,true,true]);
    if(width===320 || width===768) await snapshot("voice-ready-"+width);
  }
  await page.setViewportSize({width:390,height:844});
  await expect(page.getByRole("dialog",{name:"Talk with DW"})).toBeVisible();
  await expect(button("Close voice")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("checkbox",{name:/Include my profile/})).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button("Start voice")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("checkbox",{name:/Include my profile/})).not.toBeChecked();
  assert.deepEqual(await tracks(), []);
  await snapshot("voice-ready");
  await page.evaluate(() => (window.denied = true));
  await button("Start voice").click();
  await expect(test("text-voice-error")).toContainText("Microphone access is off");
  assert.equal(sessions.length, 0);
  await snapshot("voice-denied");
  await page.evaluate(() => (window.denied = false));
  await button("Retry voice").click();
  await expect(test("text-voice-error")).toContainText("unavailable");
  await released();
  assert.equal(sessions.length, 1);
  assert.equal(sessions[0].includeContext, false);
  assert.ok(!sessions[0].userContextSummary);
  await button("Retry voice").click();
  await page.waitForFunction(() => window.greeting?.type === "response.create", null, {
    timeout: 12000,
  });
  assert.equal(await page.evaluate(() => window.calls), 1);
  await button("Mute").click();
  assert.equal(await page.evaluate(() => window.testTracks.at(-1).enabled), false);
  await page.evaluate(() =>
    window.peerChannel.send(JSON.stringify({ type: "input_audio_buffer.speech_started" }))
  );
  await expect(test("text-voice-status")).toHaveText("Microphone muted");
  await button("Unmute").click();
  await page.evaluate(() => {
    for (const event of [
      {
        type: "conversation.item.input_audio_transcription.completed",
        transcript: "Plan my walk",
        item_id: "user1",
      },
      {
        type: "conversation.item.input_audio_transcription.completed",
        transcript: "Plan my walk",
        item_id: "user1",
      },
      { type: "response.created", response: { id: "r0", status: "in_progress" } },
      {
        type: "response.output_audio_transcript.done",
        response_id: "r0",
        output_index: 0,
        content_index: 0,
        item_id: "a0",
        transcript: "Interrupted preview only",
      },
      { type: "response.done", response: { id: "r0", status: "cancelled", output: [] } },
      // A complete response can recover a lost preview. Never save an interrupted one.
      { type: "response.created", response: { id: "no-preview", status: "in_progress" } },
      {
        type: "response.done",
        response: {
          id: "no-preview",
          status: "completed",
          output: [{
            id: "final-only",
            type: "message",
            role: "assistant",
            content: [{ type: "output_audio", transcript: "Let's plan a short walk." }],
          }],
        },
      },
      { type: "response.created", response: { id: "r1", status: "in_progress" } },
      {
        type: "response.output_audio_transcript.delta",
        response_id: "r1",
        item_id: "a1",
        output_index: 0,
        content_index: 0,
        delta: "When would ",
      },
      {
        type: "response.output_audio_transcript.done",
        response_id: "r1",
        output_index: 0,
        content_index: 0,
        transcript: "When would you like to go?",
        item_id: "a1",
      },
      ...Array(2).fill({
        type: "response.done",
        response: {
          id: "r1",
          status: "completed",
          output_modalities: ["audio"],
          output: [
            {
              id: "a1",
              type: "message",
              role: "assistant",
              status: "completed",
              content: [{ type: "output_audio", transcript: "When would you like to go?" }],
            },
          ],
        },
      }),
    ])
      window.peerChannel.send(JSON.stringify(event));
  });
  await expect(test("text-voice-status")).toHaveText("Your turn");
  await expect(test("text-voice-dw-transcript")).toContainText("When would you like to go?");
  // This includes the welcome, a user turn and two complete replies. It crosses
  // the normal auto-title threshold. Voice history must stay in this chat.
  await snapshot("voice-loop");
  await page.evaluate(() => window.peerChannel.close());
  await expect(test("text-voice-error")).toBeVisible({ timeout: 12500 });
  await released();
  await button("Continue typing").click();
  await expect(test("input-talk-message")).toBeFocused();
  await expect(page.getByText("Plan my walk", { exact: true })).toHaveCount(1);
  await expect(page.getByText("Let's plan a short walk.", { exact: true })).toHaveCount(1);
  await expect(page.getByText("When would you like to go?", { exact: true })).toHaveCount(1);
  await expect(page.getByText("Interrupted preview only", { exact: true })).toHaveCount(0);
  console.log(
    "PASS Chromium WebRTC SDP exchange with simulated data channel, stubbed token and transcript events, mic denial, connection failure and retry, mute, duplicate event and disconnect cleanup"
  );
  assert.equal(sends.filter((path) => path === "/api/chat/smart").length, 0,
    "Do not submit the voice transcript for a chat reply or an automatic title");
  stage = "dictation";
  await test("input-talk-message").fill("Keep this");
  await button("Start voice input").click();
  await page.waitForTimeout(400);
  await button("Stop recording").click();
  await expect(test("input-talk-message")).toHaveValue("Keep this One example phrase");
  await released();
  assert.equal(dictations, 1);
  await button("Start voice input").click();
  await button("Stop recording").waitFor();
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await released();
  await page.waitForTimeout(220);
  assert.equal(dictations, 1);
  assert.equal(sends.filter((path) => path.includes("chat/smart")).length, 0);
  await snapshot("dictation");
  console.log(
    "PASS MediaRecorder with synthetic audio and stubbed text, draft preserved, no autosend or background upload"
  );
  assert.deepEqual(errors, []);
} catch (e) {
  console.error(
    stage,
    page.url(),
    (await page.locator("body").innerText()).slice(0, 750),
    String(e).slice(-650)
  );
  await snapshot("issue");
  process.exitCode = 1;
} finally {
  await browser.close();
}
