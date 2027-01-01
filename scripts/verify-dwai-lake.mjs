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
async function signIn(tab, mode) {
  await tab.route("**/*", localOnly);
  await tab.goto("/login");
  const me = await tab.evaluate(
    async ({ mail, mode }) => {
      const csrf = (await (await fetch("/api/csrf-token")).json()).token;
      const r = await fetch("/api/auth/" + mode, {
        method: "POST",
        headers: { "x-csrf-token": csrf, "content-type": "application/json" },
        body: JSON.stringify({ email: mail, password: "SyntheticOnlyPassw0rd!" }),
      });
      if (!r.ok) throw Error("Test account unavailable " + r.status);
      return (await (await fetch("/api/auth/me")).json()).user;
    },
    { mail, mode }
  );
  assert.ok(me.id);
  await tab.addInitScript((id) => {
    localStorage.setItem("dw_terms_accepted", "true");
    localStorage.setItem("dw_splash_shown", "true");
    localStorage.setItem("dw_onboarding_completed:" + id, "1");
  }, me.id);
}
try {
  page.setDefaultTimeout(12000);
  page.on("pageerror", (err) => errors.push(err.message));
  const req = {
    get: async (path) => ({
      json: () => page.evaluate((p) => fetch(p).then((r) => r.json()), path),
    }),
  };
  await signIn(page, "register");
  // Deliver real POSTs, then discard only the first successful response on each path.
  await page.addInitScript(() => {
    const real = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const response = await real(input, init);
      const path = new URL(response.url).pathname;
      const flag = "lost:" + path;
      if (
        init?.method === "POST" &&
        response.ok &&
        ["/api/meal-logs", "/api/workout-sessions"].includes(path) &&
        !sessionStorage.getItem(flag)
      ) {
        sessionStorage.setItem(flag, "yes");
        throw new TypeError("Synthetic loss of acknowledgement");
      }
      return response;
    };
  });
  let number = 0;
  const click = async (text) => page.getByText(text, { exact: true }).first().click();
  const input = async (text, val) => page.getByLabel(text, { exact: true }).first().fill(val);
  const see = async (str) => expect(page.getByText(str, { exact: false }).first()).toBeVisible();
  const go = async (path) => {
    await page.goto(path);
    await expect(page.locator(".dw-scene,.dw-chat").first()).toBeVisible();
  };
  const snap = async (name) => {
    const body = page.locator(".dw-scroll,.dw-chat").first();
    await expect(body).toBeVisible();
    if (out)
      await page.screenshot({
        path: join(out, String(++number).padStart(2, "0") + "-" + name + ".png"),
        animations: "disabled",
        caret: "hide",
      });
    expect(
      await body.evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
      name + " should fit"
    ).toBe(true);
  };
  await go("/command-center");
  await snap("home");
  await click("Discover");
  await expect(page.getByTestId("discover-rail")).toBeVisible();
  const dismiss = page.getByRole("button", { name: /^Dismiss / }).first();
  const before = await dismiss.getAttribute("aria-label");
  await snap("discovery");
  await dismiss.click();
  await expect(dismiss).not.toHaveAttribute("aria-label", before);
  await click("For you");
  await expect(page.getByTestId("home-dw-carousel")).toBeVisible();
  await click("Explore all 8 dimensions");
  for (const title of [
    "Physical",
    "Emotional",
    "Intellectual",
    "Social",
    "Spiritual",
    "Occupational",
    "Financial",
    "Environmental",
  ]) {
    await click(title);
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect(page.getByText("Explore your life")).toBeVisible();
  }
  console.log("PASS authenticated browser home, discovery replacement, 8 dimensions");
  await click("Physical");
  await snap("physical");
  await click("Food & meals");
  await snap("food");
  await click("Ingredients, Allergies & Dietary Preferences");
  await input("Allergies for Me", "soy, almond");
  await click("Make my suggestions vegan");
  await click("Find meals for Me");
  await click("Pantry · 0");
  await page.locator("textarea").first().fill("oats, water");
  await click("Add to pantry");
  await click("Fridge · 0");
  await page.locator("textarea").first().fill("banana");
  await click("Add to fridge");
  await see("All ingredients listed");
  assert.equal(await page.getByText("Garden scramble").count(), 0);
  assert.equal(await page.getByText("Tofu scramble").count(), 0);
  await click("Banana oat bowl");
  await click("Save recipe");
  await click("Next step");
  await page.reload();
  await see("Step 2 of 3");
  await click("Next step");
  await click("I ate this · Log meal");
  await see("Save unconfirmed");
  await page.reload();
  await click("Retry saved meal");
  await see("Meal logged");
  await page.reload();
  await see("Meal logged");
  await page.getByText("Meal logged", { exact: true }).first().scrollIntoViewIfNeeded();
  for (const width of [320, 390, 430, 768]) {
    await page.setViewportSize({ width, height: 844 });
    const timer = page.getByLabel("Minutes", { exact: true });
    await timer.scrollIntoViewIfNeeded();
    const lines = await timer.evaluate((input) => {
      const range = document.createRange();
      range.selectNodeContents(input.parentElement.firstChild);
      return range.getClientRects().length;
    });
    assert.equal(lines, 1);
    if (width === 320 && out) await page.screenshot({ path: join(out, "timer-narrow.png") });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await snap("saved-meal");
  await click("Start timer");
  await expect(page.getByRole("timer")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("timer")).toHaveText(/^\d+:\d\d$/);
  await click("Clear timer");
  await expect(page.getByLabel("Minutes", { exact: true })).toBeVisible();
  await go("/wellness/nutrition");
  await page.getByPlaceholder("e.g. soy lecithin").fill("banana");
  await see("1 matching");
  await snap("nutrition");
  await go("/wellness/groceries");
  await page.getByPlaceholder("Apples, rice…").fill("soy milk");
  await click("Add to list");
  await see("Allergy");
  assert.equal((await (await req.get("/api/meal-logs")).json()).length, 1);
  await click("Compare two products");
  await page.locator("textarea").first().fill("whey, almond flour");
  await see("Allergy");
  await click("Product 2");
  await page.locator("textarea").first().fill("water, oats");
  await page.locator("textarea").first().fill("unreadable");
  await expect(page.getByText(/Review product 2 first/)).toHaveCount(0);
  await page.locator("textarea").first().fill("water, oats");
  await snap("comparison");

  await go("/wellness/workouts");
  await click("Show DW a machine");
  console.log("PASS browser meal storage, nutrition lookup, grocery comparisons");
  let sends = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/visual-reading") sends++;
  });
  await page.locator("input[type=file]").first().setInputFiles("client/public/icon-192.png");
  await see("Image reading is unavailable");
  await expect(page.getByText("Send photo to DW")).toHaveCount(0);
  assert.equal(sends, 0);
  await click("Discard");
  assert.equal(sends, 0);
  await input("Machine name", "Seated chest press");
  await click("The nameplate and setup match.");
  await click("Practice with DW");
  await snap("practice");
  await input("Reps completed", "8");
  await input("Load", "30");
  await click("Log set");
  await click("Save for later");
  await click("Resume with DW");
  await see("8 reps");
  await click("Finish & save");
  await see("Couldn’t confirm all sets");
  await page.reload();
  await see("8 reps");
  await click("Finish & save");
  await see("Your progress");
  assert.equal((await (await req.get("/api/workout-sessions")).json()).length, 1);
  await page.reload();
  await see("Your progress");
  await page.locator("details summary").first().click();
  await see("30 lb");
  assert.equal(
    (await (await req.get("/api/workout-sessions")).json())[0].metadata.lakeSets[0].reps,
    8
  );
  console.log("PASS browser machine practice, sets, workout synced to history after reload");
  await click("Years");
  await snap("history");
  await go("/talk");
  await page.getByPlaceholder("Ask DW…", { exact: true }).fill("Help me budget for my first home");
  await page.getByTestId("button-send-talk").click();
  await see("Review my budget");
  await click("Review my budget");
  await see("in contributions");
  await page.locator("input[type=number]").first().fill("500");
  await see("6,000");
  await click("Save scenario");
  await click("Review my budget");
  await click("Review my budget");
  await see("6,000");
  await page.getByText("Forget scenario", { exact: true }).scrollIntoViewIfNeeded();
  await snap("budget");
  await click("Chats");
  await page.getByPlaceholder("Search chats").fill("first home");
  await see("Help me budget for my first home");
  await click("Save to account");
  await see("Saved to account");
  await snap("search");
  const other = await browser.newContext(settings);
  const peer = await other.newPage();
  await signIn(peer, "login");
  await peer.goto("/talk?chats=1");
  await peer.getByPlaceholder("Search chats").fill("first home");
  await peer
    .getByText("Saved to account", { exact: true })
    .first()
    .waitFor({ state: "visible", timeout: 10000 });
  await peer
    .getByTestId(/^session-/)
    .first()
    .click();
  await expect(
    peer.getByText("Help me budget for my first home", { exact: true }).first()
  ).toBeVisible();
  await other.close();
  console.log("PASS explicit chat save and search with an independent browser profile");
  await page.reload();
  await click("Chats");
  await page.getByPlaceholder("Search chats").fill("first home");
  await see("Help me budget for my first home");
  console.log("PASS inline budget and chat history after reload");
  await page.goto("/home/tools");
  await page.getByLabel("Return to lake home").click();
  await expect(page.getByTestId("home-lake-scene")).toBeVisible();
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 844 });
    await snap("home-" + width);
    await page.getByText("Explore all 8 dimensions", { exact: true }).click();
    await click("Physical");
    await page.locator(".dw-scroll").evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await expect(page.getByLabel("Return home", { exact: true })).toBeInViewport();
    await expect(page.getByTestId("home-ask-dw")).toBeInViewport();
    await page.getByLabel("Return home", { exact: true }).click();
    await expect(page.getByTestId("home-lake-scene")).toBeVisible();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const demoDay = new Date();
  for (const [hour, phase] of [
    [8, "morning"],
    [13, "midday"],
    [18, "evening"],
    [23, "night"],
  ]) {
    demoDay.setHours(hour, 0, 0, 0);
    await page.clock.setFixedTime(demoDay);
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(page.getByTestId("home-lake-scene")).toHaveAttribute("data-daypart", phase);
    await page.evaluate(async () => {
      const hero = document.querySelector(".dw-hero");
      const bg = getComputedStyle(hero, "::before").backgroundImage;
      const match = bg.match(/url\("([^"]+)"\)/);
      if (!match) throw Error("Missing lake artwork");
      const image = new Image();
      image.src = match[1];
      await image.decode();
    });
    await snap(phase);
  }
  console.log("PASS morning, midday, evening and night lake assets");
  await page.getByRole("group", { name: "For you cards" }).press("Home");
  await click("Tomorrow’s agenda");
  const tomorrow = new Date(demoDay);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const localDate = [
    tomorrow.getFullYear(),
    String(tomorrow.getMonth() + 1).padStart(2, "0"),
    String(tomorrow.getDate()).padStart(2, "0"),
  ].join("-");
  await page.waitForURL(
    (url) => url.pathname === "/calendar" && url.searchParams.get("date") === localDate
  );
  await page.getByRole("button", { name: "Back to Home" }).click();
  await expect(page.getByTestId("home-lake-scene")).toBeVisible();
  console.log("PASS empty late evening opens the next local date and Back returns Home");

  expect(errors).toEqual([]);
  console.log("PASS real client + compiled server + PostgreSQL");
} finally {
  await browser.close();
}
