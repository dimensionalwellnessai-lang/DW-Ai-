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
  await test("checkbox-first-time-terms").click();
  await test("button-accept-terms").click();
  await skip();
  await test("input-talk-message").fill("Private visitor draft");
  await button("Return home").click();
  await expect(test("home-ask-dw")).toHaveText("Ask DW…");
  await find("allergy", "Ingredients, allergies & dietary preferences");
  const allergy = page.getByLabel("Allergies for Me", { exact: true });
  await allergy.fill("sesame");
  await text("Make my suggestions vegan").click();
  await text("Find meals for Me").click();
  await text("Pantry · 0").click();
  await page.locator("textarea").first().fill("rice, oats");
  await text("Add to pantry").click();
  await text("Pantry · 2").waitFor();
  stage = "guest register";
  await page.getByRole("link", { name: "Sign in or create an account", exact: true }).click();
  await test("tab-register").click();
  const consent = page.getByRole("checkbox", { name: /Kitchen, allergy profiles/ });
  await expect(consent).not.toBeChecked();
  await consent.check();
  await snapshot("01-consent");
  await test("input-register-email").fill(mail);
  await test("input-register-password").fill("SyntheticOnlyPassw0rd!");
  await test("input-register-confirm").fill("SyntheticOnlyPassw0rd!");
  await test("checkbox-terms").click();
  await test("button-register").click();
  await skip();
  await page.waitForURL(/wellness\/kitchen/);
  await text("Pantry · 2").click();
  await expect(button("Remove oats from Pantry")).toBeVisible();
  await expect(page.getByText(/Vegan · 1 allergy/).first()).toBeVisible();
  const me = await page.evaluate(async () => (await (await fetch("/api/auth/me")).json()).user.id);
  assert.ok(me);
  assert.ok(
    await page.evaluate((id) => {
      const key = "dwai.lake.1:kitchen:";
      return (
        sessionStorage.getItem(key + "guest")?.includes("sesame") &&
        localStorage.getItem(key + "owner:" + encodeURIComponent(id))?.includes("sesame") &&
        !localStorage
          .getItem("dw:talk:composer:owner:" + encodeURIComponent(id))
          ?.includes("Private visitor")
      );
    }, me)
  );
  console.log(
    "PASS guest setup, explicit profile selection, return to kitchen, separate chat draft"
  );
  stage = "kitchen draft";
  await text("More ideas from my kitchen").click();
  await expect(test("input-talk-message")).toHaveValue(/rice, oats.*vegan/);
  await expect(page.getByText("From Food & meals", { exact: true })).toBeVisible();
  assert.ok(!/rice|oats|sesame/.test(page.url()));
  await snapshot("02-kitchen-draft");
  await test("input-talk-message").focus();
  await page.keyboard.press("End");
  await page.keyboard.type(" Keep it simple.");
  await button("Back").click();
  await expect(text("Pantry · 2")).toBeVisible();
  await expect(text("More ideas from my kitchen")).toBeInViewport();
  await search();
  await text("How to use Kitchen").click();
  await expect(page.getByText(/Choose Fridge, Pantry or Freezer/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button("Search DWAI")).toBeFocused();
  stage = "machine draft";
  await find("equipment", "Show DW a machine");
  await button("Open camera").click();
  await expect(page.getByText(/Camera unavailable/)).toBeVisible();
  await page.getByLabel("Machine name", { exact: true }).fill("Studio pulley 18");
  await snapshot("03-machine-denied");
  await text("Ask about this model").click();
  await expect(test("input-talk-message")).toHaveValue(/Studio pulley 18/);
  await expect(text("From Workouts")).toBeVisible();
  await expect(test("restore-unsent-draft")).toBeVisible();
  await snapshot("04-machine-draft");
  await test("restore-unsent-draft").click();
  await expect(test("input-talk-message")).toHaveValue(/rice, oats.*Keep it simple/);
  await page.goBack();
  await expect(page.getByLabel("Machine name", { exact: true })).toHaveValue("Studio pulley 18");
  assert.deepEqual(sends, []);
  console.log(
    "PASS two unsent contextual drafts, original controls and scroll restored, camera denied with manual recovery and zero sends"
  );
  stage = "guided tour";
  await find("tutorial", "Guided app tour");
  await text("Take the Guided Tour").click();
  const guide = page.getByRole("dialog", { name: "Guided app tour" });
  for (const [index, target] of [
    null,
    "input-talk-message",
    null,
    "button-history",
    "home-dimensions",
    "home-calendar",
    "home-menu",
    null,
  ].entries()) {
    await expect(
      guide.getByRole("button", { name: "Go to tour step " + (index + 1), exact: true })
    ).toHaveAttribute("aria-current", "step");
    if (target) await expect(test(target)).toBeInViewport();
    await guide
      .getByRole("button", { name: index === 7 ? "Finish Tour" : "Next", exact: true })
      .click();
  }
  await expect(guide).toHaveCount(0);
  await expect(test("home-ask-dw")).toBeVisible();
  console.log("PASS guided tour across Home and chat, search help and keyboard focus return");
  stage = "responsive layout";
  await page.addStyleTag({
    content:
      ":root{--header-top:33px!important;--sab:20px!important;--sal:6px!important;--sar:6px!important}",
  });
  for (const [width, height] of [
    [320, 640],
    [360, 740],
    [375, 812],
    [390, 844],
    [414, 896],
    [430, 932],
    [768, 1024],
  ]) {
    stage = "insets and keyboard " + width;
    await page.setViewportSize({ width, height });
    await page.locator(".dw-scroll").evaluate((el) => (el.scrollTop = 0));
    await expect(test("home-menu")).toBeInViewport();
    await expect(test("home-ask-dw")).toBeInViewport();
    await fits(
      ".dw-scroll,.dw-plan-bar,.dw-pill,.dw-views,.dw-explore,.dw-hero,.dw-line,.dw-time a,.dw-bar"
    );
    const top = await test("home-menu").boundingBox(),
      ask = await test("home-ask-dw").boundingBox();
    assert.ok(top.y >= 33 && ask.y + ask.height <= height - 20);
    await snapshot("home-insets-" + width);
    await test("home-calendar").click();
    await expect(page.getByRole("tab", { name: "Agenda", exact: true })).toBeVisible();
    await fits(".dw-plan-bar,.dw-plan-title,[role=tablist],[role=tabpanel],.dw-pill");
    await page.getByRole("tab", { name: "Agenda", exact: true }).press("End");
    await expect(page.getByRole("tab", { name: "Events", exact: true })).toBeFocused();
    await expect(text("No events scheduled")).toBeVisible();
    await expect(button("Add an event")).toBeVisible();
    const bar = await page.locator(".dw-plan-bar").boundingBox();
    const title = await test("text-page-title").boundingBox();
    assert.ok(bar.y >= 33 && bar.y + bar.height <= title.y, "Calendar header overlapped its title");
    await snapshot("events-insets-" + width);
    await button("Back to Home").click();
    await test("home-ask-dw").click();
    const composer = test("input-talk-message");
    await expect(composer).toHaveAttribute("placeholder", "Ask DW…");
    await composer.focus();
    await page.setViewportSize({ width, height: Math.max(360, height - 288) });
    await composer.fill("Revise an unsent draft");
    if (width === 320) {
      await context.setOffline(true);
      await expect(test("connection-status")).toBeVisible();
      await composer.press("Enter");
      await expect(composer).toHaveValue("Revise an unsent draft");
      await context.setOffline(false);
      await expect(test("connection-status")).toHaveCount(0);
    }
    await expect(composer).toBeFocused();
    await expect(composer).toBeInViewport();
    await expect(test("button-send-talk")).toBeInViewport();
    await fits(".dw-chat,.dw-bar,.chat-input-area");
    if (width === 320) await snapshot("05-short-viewport");
    await page.setViewportSize({ width, height });
    await button("Back").click();
    await expect(test("home-ask-dw")).toBeVisible();
  }
  console.log(
    "PASS 320, 360, 375, 390, 414, 430 and 768px. Simulated top, side and bottom insets, short keyboard viewport, focus and Back"
  );
  stage = "guest return";
  await test("home-menu").click();
  await test("button-signout").click();
  await expect(test("input-talk-message")).toHaveValue("Private visitor draft", { timeout: 12000 });
  assert.deepEqual(sends, []);
  assert.deepEqual(errors, []);
  console.log(
    "PASS original guest draft restored on sign out, no photo, chat or outcome transmitted"
  );
} catch (e) {
  console.error("Continuity failed at", stage);
  await snapshot("debug").catch(() => {});
  throw e;
} finally {
  await browser.close();
}
