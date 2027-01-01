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

  const mode = process.env.DWAI_REVIEW_PATH;
  if (mode === "activity") {
    stage = "workout library";
    await go("/workout");
    await test("tab-library").click();
    await test("button-start-session-0").click();
    const title = "Morning Energy Boost";
    await expect(dialog.getByRole("heading", { name: title })).toBeVisible();
    await snapshot("preview");
    await button("Start this activity").click();
    await dialog.getByText("Step 1 of 6").waitFor();
    await button("Done with this step").click();
    await dialog.getByText("Step 2 of 6").waitFor();
    const log = test("set-entry");
    await log.locator("summary").click();
    await log.getByLabel("Seconds").fill("25");
    await button("Log set").click();
    await expect(log.getByText(/Set 1 · 25 sec/)).toBeVisible();
    await snapshot("set");
    await button("Pause & close").click();
    await expect(dialog).toBeHidden();
    stage = "resume";
    await go("/wellness/physical");
    await button("Resume with DW").click();
    await dialog.getByText("Step 2 of 6").waitFor();
    await expect(log.locator("summary")).toContainText("1 of 3");
    await snapshot("resume");
    for (let step = 2; step <= 6; step++) {
      await dialog.getByText("Step " + step + " of 6").waitFor();
      if (step === 5) {
        await log.locator("summary").click();
        await log.getByLabel("Reps").fill("12");
        await button("Log set").click();
        await expect(log.getByText(/Set 1 · 12 reps/)).toBeVisible();
      }
      await button("Done with this step").click();
    }
    stage = "workout receipt";
    let payload;
    await page.route(
      "**/api/life-os/together/workout-outcome",
      async (route) => {
        payload = route.request().postDataJSON();
        const res = await route.fetch();
        assert.equal(res.status(), 200);
        await route.abort();
      },
      { times: 1 }
    );
    await button("Save to workout history").click();
    await expect.poll(async () => (await get("/api/workout-sessions")).length).toBe(1);
    const retry = await page.evaluate(async (body) => {
      const token = await (await fetch("/api/csrf-token")).json();
      return (
        await fetch("/api/life-os/together/workout-outcome", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": token.csrfToken ?? token.token,
          },
          body: JSON.stringify(body),
        })
      ).status;
    }, payload);
    assert.equal(retry, 200);
    await page.reload();
    const actual = await get("/api/workout-sessions");
    assert.equal(actual.length, 1);
    assert.equal(actual[0].title, title);
    assert.equal(actual[0].metadata.loggedSets.length, 2);
    assert.equal((await get("/api/workout-sessions/analytics")).totalSessions, 1);
    for (const [path, label] of [
      ["/wellness/physical", "physical"],
      ["/workout/analytics", "analytics"],
      ["/weekly-review", "week"],
    ]) {
      await go(path);
      await expect(test("workout-receipt").filter({ hasText: title })).toHaveCount(1);
      await expect(test("workout-receipt").first()).toContainText("2 sets logged");
      if (label === "analytics") await expect(text("25 s")).toBeVisible();
      await snapshot(label);
    }
    await test("workout-receipt").first().click();
    await expect(page.getByRole("heading",{name:"1 session · 25 s logged"})).toBeVisible();
    await expect(test("training-record")).toContainText("25 sec");
    await expect(test("training-record")).toContainText("12 reps");
    await snapshot("history");
    console.log(
      "PASS one workout across library, pause, resume, lost confirmation, retry, Physical, analytics, weekly review, History"
    );
    await go("/recovery");
    const pick = page.locator("[data-testid^=card-recovery-suggested]").first();
    await pick.click();
    const practice = await pick.locator("h3,h4").first().innerText();
    await test("button-save-suggestion").click();
    await link("Saved routines").click();
    await button("Open " + practice).click();
    await page.reload();
    await expect(text(practice)).toBeVisible();

    await expect(test("step-0")).toBeVisible();
    await snapshot("recovery-steps");
    await button("Adjust steps").click();
    const field = page.getByLabel("One step per line");
    await field.fill("Cancelled");
    await button("Cancel changes").click();
    await expect(test("step-0")).not.toContainText("Cancelled");
    await button("Adjust steps").click();
    await field.fill("Rest on a chair\nStretch if comfortable\nPause");
    await button("Save steps").click();
    await page.reload();
    await expect(test("step-0")).toContainText("Rest on a chair");
    await snapshot("routine");
    console.log("PASS recovery opens with real steps, cancel, edit, reload");
    assert.deepEqual(errors, []);
    stage = "manual tracker";
    await go("/workout?view=library");
    await test("card-workout-0").locator("h3").first().click();
    await button("Manual tracker").click();
    await expect(dialog.getByRole("switch",{name:"Voice coach"})).toHaveAttribute("aria-checked","false");
    await expect(dialog).toContainText("Voice is off");
    await page.setViewportSize({width:320,height:740});
    const historyBox=await button("Session history").boundingBox();
    const closeBox=await button("Close").last().boundingBox();
    assert.ok(historyBox && closeBox && historyBox.x+historyBox.width<=closeBox.x);
    await page.setViewportSize({width:390,height:844});
    await page.route(
      "**/api/workout-sessions",
      async (route) => {
        if (route.request().method() !== "POST") return route.continue();
        const response = await route.fetch();
        assert.equal(response.status(), 201);
        await route.abort();
      },
      { times: 1 }
    );
    await button("Start Session").click();
    await dialog.getByText(/Couldn’t confirm the start/).waitFor();
    await snapshot("manual-retry");
    await button("Start Session").click();
    await button("Mark Complete").click();
    for (let i = 0; i < 5; i++) await button("Next step").click();
    await button("Mark Complete").click();
    await button("Finish Session").click();
    await expect(dialog).toContainText("2 of 6 steps logged");
    const records = await get("/api/workout-sessions");
    assert.equal(records.length, 2);
    assert.equal(records.filter((w) => w.status === "completed").length, 2);
    const finishClose = dialog.locator("button.bg-primary").filter({hasText:"Close"});
    await finishClose.hover();
    await expect(finishClose).toHaveCSS("background-color","rgb(136, 232, 197)");
    await snapshot("manual-done");
    await finishClose.click();
    await expect(dialog).toBeHidden();
    console.log("PASS manual tracker lost start confirmation, one additional session after retry");
    assert.deepEqual(errors, []);
  } else if (mode === "deeper") {
    const ok = [];
    const problems = [];
    async function flow(name, fn) {
      stage = name;
      try {
        await fn();
        ok.push(name);
        console.log("PASS", name);
      } catch (e) {
        problems.push(name);
        console.log(
          name,
          (await page.locator("body").innerText()).slice(-300),
          String(e).slice(-240)
        );
        await snapshot("issue-" + name);
      }
    }
    page.setDefaultTimeout(4600);
    await flow("dimension", async () => {
      await go("/wellness/social");
      await button("+ Choose a step").click();
      await page.getByLabel("One thing I want to do").fill("Call Mina for a walk");
      await page.getByLabel("Also helps").selectOption("physical");
      await button("Save step").click();
      await page.getByText("0 of 1 complete", { exact: true }).first().waitFor();
      await snapshot("shared-social");
      await link("See in Master Life Plan ›").click();
      const step = page.getByRole("link").filter({ hasText: "Call Mina for a walk" });
      await step.waitFor();
      await snapshot("areas-step");
      await step.click();
      const tasks = await get("/api/tasks");
      const selected = tasks.find((t) => t.title === "Call Mina for a walk");
      assert.equal(new URL(page.url()).searchParams.get("selected"), selected.id);
      await test("button-toggle-task-" + selected.id).click();
      await expect
        .poll(async () => (await get("/api/tasks")).find((t) => t.id === selected.id).isCompleted)
        .toBe(true);
      await go("/wellness/physical");
      await page.getByText("1 of 1 complete", { exact: true }).first().waitFor();
      await go("/wellness/social");
      await expect(step).toHaveCount(1);
      await snapshot("shared-done");
    });
    await flow("project", async () => {
      await page.route("**/api/projects", (r) => r.abort(), { times: 1 });
      await go("/projects");
      await button("Retry projects").waitFor();
      await snapshot("offline");
      await button("Retry projects").focus();
      await page.keyboard.press("Enter");
      await expect(button("Retry projects")).toHaveCount(0);
      await test("btn-create-project").click();
      await test("input-project-name").fill("Portfolio notes");
      await test("btn-submit-project").click();
      await text("Portfolio notes").waitFor();
      const projects = await get("/api/projects");
      const project = projects.find((record) => record.name === "Portfolio notes");
      await test("project-menu-" + project.id).click();
      await text("Park").click();
      await expect
        .poll(async () => (await get("/api/projects/" + project.id)).status)
        .toBe("parked");
      await page.reload();
      await test("filter-parked").click();
      await expect(text("Portfolio notes")).toBeVisible();
      await snapshot("parked");
    });
    await flow("relationship", async () => {
      await go("/relationships");
      await test("button-add-person").click();
      await test("input-person-name").fill("Mina");
      await test("button-save-person").click();
      await text("Mina").waitFor();
      const p = (await get("/api/people")).find((p) => p.name === "Mina");
      await test("button-edit-" + p.id).click();
      await test("input-person-name").fill("Mina B");
      await test("button-save-person").click();
      await text("Mina B").waitFor();
      await page.reload();
      await text("Mina B").waitFor();
      assert.equal((await get("/api/people")).length, 1);
      await snapshot("person");
    });
    await flow("budget", async () => {
      await go("/finances");
      await test("button-add-account").click();
      await test("input-account-name").fill("Travel fund");
      await test("input-account-balance").fill("240");
      await test("button-save-account").click();
      await text("Travel fund").waitFor();
      await page.reload();
      await text("Travel fund").waitFor();
      assert.equal((await get("/api/finance/accounts")).length, 1);
      await text("Travel fund").scrollIntoViewIfNeeded();
      await snapshot("account");
    });
    await flow("private", async () => {
      await go("/spiritual");
      await test("tab-pray").click();
      await test("input-prayer-intention").fill("A quiet walk before the day begins");
      await expect(test("switch-share-collective")).toHaveAttribute("aria-checked", "false");
      await test("button-save-prayer").click();
      await expect.poll(async () => (await get("/api/prayer-entries")).length).toBe(1);
      await page.reload();
      await test("tab-pray").click();
      assert.equal((await get("/api/prayer-entries"))[0].shareCollective, false);
      await snapshot("reflection");
    });
    await flow("cosmic", async () => {
      await go("/cosmic");
      await test("tab-cosmic-readings").click();
      await expect(test("tab-cosmic-readings")).toHaveAttribute("aria-selected", "true");
      await snapshot("reading");
    });
    await flow("community", async () => {
      await go("/community");
      const card = page.locator('a[href*="/community/b/"]').first();
      await card.click();
      await page.waitForURL(/community\/b/);
      await snapshot("board");
      await page.goBack();
      await page.waitForURL(/\/community$/);
    });
    await flow("learning", async () => {
      await go("/wellness/intellectual");
      await button("+ Choose a step").click();
      await page.getByLabel("One thing I want to do").fill("Practice two new Spanish phrases");
      await page.getByLabel("Also helps").selectOption("occupational");
      await button("Save step").click();
      await text("0 of 1 complete").waitFor();
      await go("/wellness/occupational");
      await page
        .getByRole("link")
        .filter({ hasText: "Practice two new Spanish phrases" })
        .waitFor();
      await snapshot("learning");
    });
    await flow("environment", async () => {
      await go("/wellness/environmental");
      await button("+ Choose a step").click();
      await button("Save step").click();
      await text("0 of 1 complete").waitFor();
      await page.reload();
      await text("0 of 1 complete").waitFor();
      await snapshot("home-plan");
      await link("See in Master Life Plan ›").click();
      await text("1 of 3 complete").waitFor();
      await snapshot("together");
      assert.equal((await get("/api/tasks")).length, 3);
    });
    await flow("goal", async () => {
      await go("/goals");
      await test("button-new-goal").click();
      await test("input-goal-title").fill("Read a short story in Spanish");
      await test("button-save-goal").click();
      await text("Read a short story in Spanish").waitFor();
      await page.reload();
      await text("Read a short story in Spanish").waitFor();
      assert.equal((await get("/api/goals")).length, 1);
      await snapshot("goal");
    });
    assert.deepEqual([...errors, ...problems], []);
  } else if (mode === "wellness") {
    const bad = new Set();
    page.on("response", async (r) => {
      if (r.url().includes("/api/") && r.status() >= 400)
        bad.add(r.status() + " " + new URL(r.url()).pathname);
    });
    for (const path of [
      "/wellness/occupational",
      "/projects",
      "/relationships",
      "/community",
      "/spiritual",
      "/cosmic",
      "/values-rules-profile",
      "/finances",
      "/goals",
      "/library",
      "/mood-tracker",
      "/feed",
      "/plans",
      "/workout",
      "/workout/analytics",
      "/recovery",
      "/my-life?view=areas",
    ]) {
      await go(path);
      const id = path.replaceAll("/", "-").replaceAll("?", "-").replaceAll("=", "-").slice(1);
      await snapshot(id);
      for (const width of [320, 430, 768, 390]) {
        await page.setViewportSize({ width, height: width === 768 ? 1024 : 844 });
        await page.evaluate(
          () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        );
        await fits(".dw-plan-bar,.dw-plan-title h1");
        if (path === "/relationships") {
          await expect(test("tab-crm")).toHaveText("People");
          await fits("[role=tab]");
        }
        if (path === "/goals") {
          const contrast = await test("button-new-goal").evaluate((el) => {
            const lum = (color) => {
              const c = color.match(/[0-9.]+/g).map(Number).slice(0,3).map(k=>k/255)
                .map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
              return c[0]*0.2126+c[1]*0.7152+c[2]*0.0722;
            };
            const style = getComputedStyle(el);
            const a = lum(style.color), b = lum(style.backgroundColor);
            return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
          });
          assert.ok(contrast >= 4.5, "New Goal text contrast " + contrast);
        }
        if (["workout", "my-life-view-areas"].includes(id) && width !== 390)
          await snapshot(id + "-" + width);
      }
      console.log(
        path,
        page.url().replace(baseURL, ""),
        (await page.locator("main#main-content").innerText()).replace(/\s+/g, " ").slice(0, 74),
        [...bad].join(" ")
      );
      assert.deepEqual([...bad].filter(r=>!(path==="/cosmic" && r==="404 /api/astrology/chart")),[]);
      bad.clear();
    }
    assert.deepEqual(errors, []);
  } else throw Error("Unknown workspace scenario");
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
