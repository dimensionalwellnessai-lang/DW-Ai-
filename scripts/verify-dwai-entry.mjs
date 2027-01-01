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

  const scenario = process.env.DWAI_REVIEW_PATH ?? "guest";
  if (scenario === "guest") {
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
      await expect(text("My guest garden plan")).toHaveCount(0);
      await expect(test("input-talk-message")).not.toHaveValue("Guest thought");
      assert.ok(!JSON.stringify(await get("/api/conversations")).includes("My guest garden plan"));
    };
    const logout = async () => {
      await page.goto("/command-center");
      await test("home-menu").click();
      await test("button-signout").click();
      await expect(test("input-talk-message")).toHaveValue("Guest thought", { timeout: 12000 });
      await expect(text("My guest garden plan")).toBeVisible();
    };
    const saveNote = async (title) => {
      await test("button-new-entry").click();
      await test("input-entry-title").fill(title);
      await test("input-entry-content").fill("A short walk helped today");
      await test("button-save-entry").click();
      await expect(text(title)).toBeVisible();
    };
    stage = "guest setup";
    await skip();
    await test("input-talk-message").fill("My guest garden plan");
    await test("button-send-talk").click();
    await page
      .getByText(/DW couldn’t complete this reply/)
      .first()
      .waitFor();
    await page.reload();
    await expect(text("My guest garden plan")).toBeVisible();
    await test("input-talk-message").fill("Guest thought");
    stage = "guest routines";
    await page.goto("/routines");
    await button("Morning Routine").click();
    await test("button-add-step").click();
    await test("input-new-step").fill("Guest only step");
    await test("button-confirm-new-step").click();
    await test("button-add-to-routines").click();
    await button("Open Morning Routine").click();
    await test("button-add-task-5").click();
    await page.goto("/tasks");
    await page.getByRole("checkbox", { name: "Guest only step" }).check();
    await page.reload();
    await expect(page.getByRole("checkbox", { name: "Guest only step" })).toBeChecked();
    await snapshot("guest-tasks");
    stage = "guest calendar";
    await page.goto("/calendar");
    await link("View or add device events").click();
    for (const t of ["Guest pottery", "Guest walk"]) {
      await test("button-add-event").click();
      await test("input-event-title").fill(t);
      await test("button-save-event").click();
      await expect(test("input-event-title")).toBeHidden();
      await expect
        .poll(() =>
          page.evaluate(
            (s) => JSON.parse(localStorage.dw_guest_data).calendarEvents.some((e) => e.title === s),
            t
          )
        )
        .toBe(true);
    }
    stage = "guest journal";
    await page.goto("/journal");
    await saveNote("Guest notes");
    console.log(
      "PASS guest task from custom routine, reload, local calendar, journal and unsent chat"
    );
    stage = "account registration";
    await login(mail, true);
    const me = (await get("/api/auth/me")).user.id;
    assert.deepEqual(await get("/api/tasks"), []);
    assert.deepEqual(await get("/api/calendar"), []);
    await page.goto("/journal");
    await saveNote("Owner notes");
    await expect(text("Guest notes")).toHaveCount(0);
    await page.goto("/routines");
    await test("card-suggested-morning").waitFor();
    await expect(button("Open Morning Routine")).toHaveCount(0);
    stage = "account task";
    await button("Morning Routine").click();
    await test("button-add-task-0").click();
    await expect.poll(async () => (await get("/api/tasks")).length).toBe(1);
    const task = (await get("/api/tasks"))[0];
    assert.equal(task.userId, me);
    await page.goto("/tasks?selected=" + task.id);
    await expect(text(task.title)).toBeVisible();
    stage = "calendar selection";
    await page.goto("/calendar/manage");
    await button("Review device event import").click();
    await expect(button("Import my device events")).toBeDisabled();
    await page.getByRole("checkbox", { name: /Guest pottery/ }).check();
    await snapshot("calendar-choice");
    await button("Import my device events").click();
    await page.getByText("1 device event saved", { exact: false }).waitFor();
    assert.deepEqual(
      (await get("/api/calendar")).map((e) => e.title),
      ["Guest pottery"]
    );
    await page.reload();
    await button("Review device event import").click();
    await expect(page.getByRole("checkbox", { name: /Guest pottery/ })).toHaveCount(0);
    await expect(page.getByRole("checkbox", { name: /Guest walk/ })).not.toBeChecked();
    console.log(
      "PASS one selected calendar import without duplication, separate guest task and account task"
    );
    stage = "settings and tour";
    await page.goto("/home/tools");
    await test("tools-section-journal").waitFor();
    await page.getByRole("searchbox", { name: "Find a tool or setting" }).fill("privacy");
    await link("Privacy").click();
    await expect(page.locator("#setting-privacy")).toBeFocused();
    await snapshot("privacy");
    await button("Go back").click();
    await expect(page.getByRole("searchbox").first()).toHaveValue("privacy");
    await find("notifications", "Notifications");
    await expect(page.locator("#setting-notifications")).toBeFocused();
    await page.getByLabel("Find a setting").fill("tour");
    await link("App Tours").click();
    await expect(page.locator("#setting-tours")).toBeFocused();
    await find("finish setup", "Finish setup");
    await test("button-use-text-instead").click();
    await test("input-text-message").fill("Unsent setup note");
    await page.reload();
    await test("button-use-text-instead").click();
    await expect(test("input-text-message")).toHaveValue("Unsent setup note");
    await snapshot("restore");
    console.log("PASS search, settings destinations, focus, Back and private setup draft recovery");
    stage = "guest sign out";
    await logout();
    await page.goto("/journal");
    await text("Guest notes").waitFor();
    await expect(text("Owner notes")).toHaveCount(0);
    await page.goto("/tasks");
    await expect(page.getByRole("checkbox", { name: "Guest only step" })).toBeChecked();
    await page.goto("/routines");
    await button("Open Morning Routine").click();
    await expect(text("Guest only step")).toBeVisible();
    assert.equal(
      await page.evaluate(() => JSON.parse(localStorage.dw_guest_data).calendarEvents.length),
      2
    );
    stage = "second account";
    await login("second-" + mail, true);
    assert.deepEqual(await get("/api/tasks"), []);
    assert.deepEqual(await get("/api/calendar"), []);
    await page.goto("/journal");
    await test("button-new-entry").waitFor();
    await expect(text("Owner notes")).toHaveCount(0);
    await page.goto("/voice-onboarding?resume=1");
    await test("button-use-text-instead").click();
    await expect(test("input-text-message")).toHaveValue("");
    await logout();
    stage = "returning account login";
    await login(mail);
    await page.goto("/journal");
    await expect(text("Owner notes")).toBeVisible();
    assert.deepEqual(
      (await get("/api/tasks")).map((t) => t.id),
      [task.id]
    );
    assert.deepEqual(
      (await get("/api/calendar")).map((e) => e.title),
      ["Guest pottery"]
    );
    console.log(
      "PASS guest recovery and account switch, returning sign-in preserves owner records"
    );
    assert.deepEqual(errors, []);
  } else if (scenario === "tools") {
    const link = (name) => page.getByRole("link", { name, exact: true });
    const get = (path) =>
      page.evaluate(async (p) => {
        const r = await fetch(p);
        if (!r.ok) throw Error(p + ": " + r.status);
        return r.json();
      }, path);
    await skip();
    await test("input-talk-message").waitFor();
    await page.goto("/login");
    await test("link-forgot-password").click();
    await test("input-forgot-email").fill("fictional@example.test");
    await test("button-cancel-forgot").click();
    await page.goto("/reset-password?token=expired-local-code");
    await test("button-back-login").waitFor();
    await snapshot("invalid-link");
    await test("button-back-login").click();
    await test("tab-register").click();
    await test("input-register-email").fill(mail);
    await test("input-register-password").fill("SyntheticOnlyPassw0rd!");
    await test("input-register-confirm").fill("SyntheticOnlyPassw0rd!");
    await test("checkbox-terms").click();
    await test("button-register").click();
    await skip();
    await page.waitForURL(/command-center|talk/);
    stage = "meal prep";
    await page.goto("/meal-prep");
    await test("card-nutrition-category-grocery").click();
    await test("input-quick-add-grocery").fill("Chickpeas");
    await test("button-add-grocery-item").click();
    await text("Chickpeas").waitFor();
    await link("Grocery builder list").click();
    const choose = page.locator("[data-testid^=button-select-list-]").first();
    await choose.click();
    const item = page.locator("[data-testid^=checkbox-item-]").first();
    await expect(item.locator("..")).toContainText("Chickpeas");
    await item.click();
    await expect(item).toBeChecked();
    await page.reload();
    await expect(item).toBeChecked();
    await snapshot("device-list");
    assert.deepEqual(await get("/api/shopping-lists"), []);
    await link("Account shopping lists").click();
    await expect(text("Chickpeas")).toHaveCount(0);
    await test("button-create-list").click();
    await test("input-add-item").fill("Arborio rice");
    await test("button-add-item").click();
    await text("Arborio rice").waitFor();
    await item.click();
    await expect(item).toBeChecked();
    const id = new URL(page.url()).searchParams.get("list");
    assert.ok(id);
    await expect
      .poll(async () => (await get("/api/shopping-lists/" + id)).items[0]?.isChecked)
      .toBe(true);
    await page.reload();
    await expect(item).toBeChecked();
    await snapshot("saved-list");
    console.log(
      "PASS meal plan to device grocery list, account list, real checked state after reload"
    );
    stage = "workout";
    await page.goto("/workout");
    await test("tab-library").click();
    await test("card-workout-0").waitFor();
    const title = await test("card-workout-0").locator("h3").first().innerText();
    await test("save-library-0").click();
    await expect(test("save-library-0")).toHaveText("Saved in My Plans");
    await test("tab-plans").click();
    await page.reload();
    await expect(test("button-start-saved-0")).toBeVisible();
    assert.equal(
      (await get("/api/library?type=workout")).filter((w) => w.title === title).length,
      1
    );
    await test("button-start-saved-0").scrollIntoViewIfNeeded();
    await snapshot("saved-workout");
    await test("tab-library").click();
    await link("Workout analytics").click();
    await text("Total Sessions").waitFor();
    await button("Go back").click();
    await expect(test("tab-library")).toHaveAttribute("aria-selected", "true");
    await link("Recovery").click();
    const pick = page.locator("[data-testid^=card-recovery-suggested]").first();
    await pick.click();
    const practice = await pick.locator("h3,h4").first().innerText();
    await test("button-save-suggestion").click();
    await link("Saved routines").click();
    await button("Open " + practice).click();
    await page.reload();
    await expect(text(practice)).toBeVisible();
    await snapshot("recovery-saved");
    console.log(
      "PASS workout library, analytics, Back restores tab, recovery routine opens by stable ID"
    );
    stage = "practice";
    await page.goto("/my-life");
    await link("Open Becoming Me and practice plans").click();
    await button("Use a three-step starter").click();
    await button("Approve 3 ordered steps").click();
    await page.getByLabel("Outcome", { exact: true }).waitFor();
    const first = (await get("/api/operating-cycle/journey")).plan.taskId;
    assert.ok((await get("/api/tasks")).some((t) => t.id === first && !t.isCompleted));
    await page.getByLabel("Outcome", { exact: true }).fill("Identified a useful transition");
    await button("Record completion").click();
    await expect
      .poll(async () => (await get("/api/operating-cycle/journey")).plan.taskId)
      .not.toBe(first);
    const current = (await get("/api/operating-cycle/journey")).plan.taskId;
    assert.ok(current);
    const tasks = await get("/api/tasks");
    assert.ok(tasks.some((t) => t.id === first && t.isCompleted));
    assert.equal(tasks.filter((t) => t.id === current && !t.isCompleted).length, 1);
    await page.reload();
    await page.getByLabel("Outcome", { exact: true }).waitFor();
    await snapshot("practice");
    await link("View current task").click();
    assert.equal(new URL(page.url()).searchParams.get("selected"), current);
    await expect(text(tasks.find((task) => task.id === current).title)).toBeVisible();
    await button("Go back").click();
    await page.getByLabel("Outcome", { exact: true }).waitFor();
    console.log(
      "PASS Becoming Me custom plan creates a canonical task, records an outcome and advances once"
    );
    stage = "master life plan";
    await link("Master Life Plan").click();
    await test("master-plan-view-areas").click();
    await test("master-plan-view-library").click();
    await test("master-plan-view-review").click();
    await expect(test("master-plan-view-review")).toHaveAttribute("aria-current", "page");
    await test("master-plan-view-plan").click();
    await button("Start with DW").first().click();
    await expect(test("input-talk-message")).toHaveValue("Start my 90-day transformation");
    await button("Back").click();
    await expect(test("master-plan-view-plan")).toBeVisible();
    console.log("PASS Master Life Plan views, transformation chat draft and Back");
    assert.deepEqual(errors, []);
  } else if (scenario === "layout") {
    await page.waitForURL(/voice-onboarding/);
    await test("value-preview-skip").or(test("button-skip-onboarding")).first().waitFor();
    await page.waitForTimeout(480);
    await snapshot("01-hello");
    if (await test("value-preview-next").isVisible())
      for (let i = 0; i < 3; i++) await test("value-preview-next").click();
    await test("button-use-text-instead").waitFor();
    await page.waitForTimeout(660);
    await snapshot("02-options");
    await skip();
    await test("input-talk-message").waitFor();
    await page.goto("/login");
    await test("tab-register").waitFor();
    await snapshot("03-signin");
    await test("tab-register").click();
    await snapshot("04-signup");
    for (const width of [320, 360, 375, 390, 414, 430, 768]) {
      await page.setViewportSize({ width, height: width === 320 ? 640 : 844 });
      await fits(
        ".dw-entry-form input[type=email], .dw-entry-form input[type=password],.dw-entry-sky h1"
      );
      if ([320, 430, 768].includes(width)) await snapshot("signup-" + width);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await test("input-register-email").fill(mail);
    await test("input-register-password").fill("SyntheticOnlyPassw0rd!");
    await test("input-register-confirm").fill("SyntheticOnlyPassw0rd!");
    await test("checkbox-terms").click();
    await test("button-register").click();
    await skip();
    await page.waitForURL(/(command-center|talk)/);
    for (const [i, path] of [
      "/settings",
      "/tools",
      "/home/tools",
      "/workout",
      "/workout/analytics",
      "/meal-prep",
      "/shopping-list",
      "/journal",
      "/recovery",
      "/my-plan?view=learning",
      "/my-life",
      "/routines",
      "/tasks",
    ].entries()) {
      stage = path;
      await page.goto(path);
      await test("page-header").or(test("home-scroll-region")).first().waitFor();
      await page.waitForTimeout(650);
      console.log(
        path,
        new URL(page.url()).pathname,
        (await page.locator("main#main-content").innerText()).slice(0, 120).replace(/\s+/g, " ")
      );
      await snapshot(String(i + 5).padStart(2, "0") + "-tool");
      for (const width of [320, 430, 768]) {
        await page.setViewportSize({ width, height: width === 320 ? 640 : 844 });
        await fits(".dw-plan-bar,.dw-plan-title h1,.dw-directory input");
      }
      await page.setViewportSize({ width: 390, height: 844 });
      if (path === "/shopping-list") {
        await page.locator(".dw-tool-help summary").click();
        await button("Show me the controls").click();
        await test("tutorial-tooltip").waitFor();
        await test("button-next-step").click();
        await expect(test("tutorial-tooltip")).toBeHidden();
      }
    }
    assert.deepEqual(errors, []);
  } else throw Error("Unknown scenario");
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
