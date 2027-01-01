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
  stage = "goal";
  await go("/goals");
  await test("button-new-goal").click();
  await test("input-goal-title").fill("Read a Spanish story");
  await test("button-save-goal").click();
  await button("+ Plan a step").click();
  await page.getByLabel("One step toward this goal").fill("Read the opening paragraph");
  await button("Cancel").click();
  assert.equal((await get("/api/tasks")).length, 0);
  await button("+ Plan a step").click();
  await page.getByLabel("One step toward this goal").fill("Read the opening paragraph");
  await button("Save to my week").click();
  await link("See my week ›").waitFor();
  await link("See my week ›").scrollIntoViewIfNeeded();
  await snapshot("goal-action");
  const task = (await get("/api/tasks"))[0];
  assert.equal(task.goalId, (await get("/api/goals"))[0].id);
  await link("See my week ›").click();
  const box = test("weekly-goal-steps");
  await expect(box).toHaveText(/Read the opening paragraph/);
  await box.scrollIntoViewIfNeeded();
  await snapshot("goal-week");
  await box.getByRole("link").first().click();
  await test("button-toggle-task-" + task.id).click();
  await expect.poll(async () => (await get("/api/tasks"))[0].isCompleted).toBe(true);
  await go("/weekly-review");
  await expect(box).toContainText("1 of 1 done");
  await box.scrollIntoViewIfNeeded();
  await snapshot("goal-review");
  await page.reload();
  await expect(box.getByRole("link", { name: /opening paragraph/ })).toHaveCount(1);
  console.log(
    "PASS goal, cancel, weekly plan, task, completion and same item in review after reload"
  );
  await go("/cosmic");
  await test("button-add-birth-details").click();
  await test("input-quick-birth-date").fill("1993-04-07");
  await snapshot("birth");
  await test("button-quick-birth-cancel").click();
  await test("button-add-birth-details").click();
  await test("input-quick-birth-date").fill("1993-04-07");
  await test("button-quick-birth-save").click();
  await page.getByText(/Saved to your account. Guidance/).waitFor();
  await page.reload();
  await test("tab-cosmic-astrology").click();
  const consent = page.getByRole("switch", { name: "Use cosmic insights in guidance" });
  await expect(consent).toHaveAttribute("aria-checked", "false");
  await consent.click();
  await expect
    .poll(async () => (await get("/api/cosmic/consent")).useAstrologyInGuidance)
    .toBe(true);
  await consent.scrollIntoViewIfNeeded();
  await snapshot("consent");
  await consent.click();
  await expect
    .poll(async () => (await get("/api/cosmic/consent")).useAstrologyInGuidance)
    .toBe(false);
  assert.equal((await get("/api/astrology/chart")).birthDate, "1993-04-07");
  console.log("PASS chart save and reload, separate guidance off, on and revoked");
  await go("/accountability/accept-invite/" + "0".repeat(64));
  await text("Couldn’t open this invitation").waitFor();
  await button("Retry invitation").click();
  await button("Go to Home").click();
  await page.waitForURL(url=>!url.pathname.includes("invite"));
  console.log("PASS invalid invitation retry and return without sharing");
  assert.deepEqual(errors,[]);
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
