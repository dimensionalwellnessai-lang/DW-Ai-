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

  const finance = async (name) => get("/api/finance/" + name);
  const rows = async (name) => finance(name);
  const tab = async (name) => {
    stage = name;
    await test("tab-" + name).click();
  };
  const checkSize = async (selector) => {
    for (const width of [320, 360, 375, 390, 412, 430, 768]) {
      await page.setViewportSize({ width, height: width === 768 ? 1024 : 844 });
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      );
      await fits(selector);
      if ([320, 768].includes(width)) await snapshot(stage + "-" + width);
    }
    await page.setViewportSize({ width: 390, height: 844 });
  };
  await go("/finances");
  stage = "money";
  await test("finance-sources").waitFor();
  await snapshot("money");
  for (const id of ["net-worth", "income", "spend"])
    await expect(test("stat-" + id)).toHaveText("—");
  assert.equal((await finance("summary")).netWorth, null);
  assert.equal((await finance("net-worth")).length, 0);
  await checkSize(
    "[data-testid=tabs-finance] [role=tab],.dw-money-intro,.dw-money-stats>div,.dw-plan-bar"
  );
  await test("button-add-account").click();
  await test("input-account-name").fill("Rainy day");
  await test("input-account-balance").fill("0");
  await test("button-save-account").click();
  await text("Rainy day").waitFor();
  await page.reload();
  await expect(test("stat-net-worth")).toHaveText("$0.00");
  await snapshot("zero");
  await expect(test("finance-sources")).toContainText("1 manual balance");
  console.log("PASS empty summary, no false snapshot, explicit zero, seven widths");
  await tab("goals");
  await test("button-add-goal").click();
  await test("input-goal-name").fill("First home");
  await test("input-goal-target").fill("5000");
  await test("button-save-goal").click();
  await text("First home").waitFor();
  const goal = (await rows("goals"))[0];
  await test("button-edit-goal-" + goal.id).click();
  await test("input-goal-target").fill("6500");
  await test("button-save-goal").click();
  await dialog.waitFor({ state: "hidden" });
  await page.reload();
  await text("First home").waitFor();
  assert.equal((await rows("goals"))[0].targetAmount, 6500);
  await snapshot("savings-before-income");
  await tab("budgets");
  await test("input-budget-limit").fill("280");
  await test("button-save-budget").click();
  const editBudget = page.locator('[data-testid^="edit-budget-"]').first();
  await editBudget.waitFor();
  const budget = (await rows("budgets"))[0];
  await editBudget.click();
  await test("input-budget-limit").fill("325");
  await test("button-save-budget").click();
  await expect(test("text-budget-spent-" + budget.id)).toContainText("325");
  await page.reload();
  await editBudget.waitFor();
  assert.deepEqual(
    (await rows("budgets")).map((b) => b.monthlyLimit),
    [325]
  );
  await snapshot("budget-before-expense");
  await checkSize('[data-testid^="row-budget-"],[data-testid^="button-delete-budget-"]');
  console.log("PASS create and update savings goal and budget, tab restoration after reload");
  await tab("transactions");
  for (const [merchant, amount, edited] of [
    ["Market", 24, 48],
    ["Pay day", 925, 960],
  ]) {
    stage = merchant;
    await test("button-add-transaction").click();
    if (merchant === "Pay day") {
      await test("select-txn-type").click();
      await page.getByRole("option", { name: "Income", exact: true }).click();
    }
    await test("input-txn-merchant").fill(merchant);
    await test("input-txn-amount").fill(String(amount));
    await test("button-save-transaction").click();
    await text(merchant).waitFor();
    const t = (await rows("transactions")).find((t) => t.merchant === merchant);
    assert.equal(t.amount, merchant === "Market" ? -amount : amount);
    await test("button-edit-txn-" + t.id).click();
    await expect(test("input-txn-amount")).toHaveValue(String(amount));
    await test("input-txn-amount").fill(String(edited));
    if (merchant === "Pay day") {
      await test("select-txn-goal").click();
      await page.getByRole("option", { name: /First home/ }).click();
    }
    await test("button-save-transaction").click();
    await dialog.waitFor({ state: "hidden" });
    await page.reload();
    await text(merchant).waitFor();
    assert.equal(
      (await rows("transactions")).find((r) => r.id === t.id).amount,
      merchant === "Market" ? -edited : edited
    );
  }
  stage = "entries";
  await snapshot("entries");
  await checkSize(
    '[data-testid^="row-txn-"],[data-testid^="button-edit-txn-"],[data-testid^="button-delete-txn-"]'
  );
  const sum = await finance("summary");
  assert.equal(sum.monthIncome, 960);
  assert.equal(sum.monthSpend, 48);
  assert.equal(sum.budgets[0].spent, 48);
  assert.equal(sum.goals.find(g=>g.id===goal.id).currentAmount,960);
  assert.equal((await rows("goals")).find(g=>g.id===goal.id).currentAmount,960);
  assert.equal((await rows("budgets")).find(b=>b.id===budget.id).spent,48);
  await tab("goals");
  await expect(test("text-goal-progress-"+goal.id)).toContainText("960");
  await page.reload();
  await expect(test("text-goal-progress-"+goal.id)).toContainText("960");
  await test("text-goal-progress-"+goal.id).scrollIntoViewIfNeeded();
  await snapshot("savings");
  await tab("budgets");
  await expect(test("text-budget-spent-"+budget.id)).toHaveText(/48.*325/s);
  await snapshot("budget");
  assert.equal((await rows("transactions")).find((t) => t.amount > 0).goalId, goal.id);
  await tab("overview");
  await expect(test("stat-spend")).toContainText("$48");
  await expect(test("text-overview-goal-progress-"+goal.id)).toContainText("960");
  await snapshot("month");
  console.log("PASS overview and goals both show 960 after reload, food spend 48 of 325");
  await test("money-draft").click();
  await expect(test("input-talk-message")).toHaveValue(/First home.+325/s);
  assert.ok(!page.url().includes("First"));
  await snapshot("draft");
  await page.goBack();
  await test("money-draft").waitFor();
  await button("+ Choose a step").click();
  await page.getByLabel("One thing I want to do").fill("Review my home savings on payday");
  await button("Save step").click();
  await text("0 of 1 complete").waitFor();
  await link("See in Master Life Plan ›").click();
  await page.getByRole("link").filter({ hasText: "Review my home savings on payday" }).waitFor();
  await snapshot("plan");
  await page.reload();
  await page.getByRole("link").filter({ hasText: "Review my home savings on payday" }).waitFor();
  console.log(
    "PASS signed income and expense editing, linked goal, budget spend, private draft, Back, step in Master Life Plan"
  );
  await go("/finances?tab=transactions");
  for (const t of await rows("transactions")) {
    await test("button-delete-txn-" + t.id).click();
    await test("row-txn-" + t.id).waitFor({ state: "hidden" });
  }
  await tab("goals");
  await expect(test("text-goal-progress-"+goal.id)).toContainText("$0");
  assert.equal((await rows("goals"))[0].currentAmount,0);
  assert.equal((await rows("budgets"))[0].spent,0);
  await test("button-delete-goal-" + goal.id).click();
  await test("button-delete-goal-" + goal.id).waitFor({ state: "hidden" });
  await tab("budgets");
  await test("button-delete-budget-" + budget.id).click();
  await editBudget.waitFor({ state: "hidden" });
  await page.reload();
  const cleaned = await finance("summary");
  assert.deepEqual(
    [cleaned.monthIncome, cleaned.monthSpend, cleaned.budgets.length, cleaned.goals.length],
    [null, null, 0, 0]
  );
  console.log("PASS deletion of both entries, goal and budget, verified after reload");
  await go("/feed");
  stage = "discover";
  const lead = test("discovery-first");
  const heading = lead.locator("h2");
  await heading.waitFor();
  await snapshot("discover");
  const original = await heading.innerText();
  await lead.getByRole("button", { name: "Not for me" }).click();
  await expect(heading).not.toHaveText(original);
  await heading.waitFor();
  await snapshot("fresh");
  await page.reload();
  await heading.waitFor();
  await expect(heading).not.toHaveText(original);
  const next = await heading.innerText();
  await lead.getByRole("button", { name: "Save to Explore" }).click();
  await expect(lead.getByRole("button", { name: "Saved to Explore" })).toBeVisible();
  await link("Saved").click();
  await text(next).waitFor();
  await page.reload();
  await text(next).waitFor();
  await snapshot("saved");
  console.log("PASS dismissal, replacement, saved content after reload");
  await go("/plans");
  stage = "projects";
  await test("button-new-plan").waitFor();
  await snapshot("projects");
  await checkSize(".dw-collection,.dw-plan-title h1");
  await test("button-new-plan").click();
  await test("input-plan-name").fill("First home");
  await test("button-create-plan").click();
  const project = page.locator('[data-testid^="card-plan-"]').first();
  await project.waitFor();
  const id = (await get("/api/plans"))[0].id;
  await project.click();
  await page.waitForURL("**/plans/" + id);
  await page.reload();
  await text("First home").waitFor();
  await snapshot("project");
  await test("input-plan-chat").fill("Check my deposit amount");
  await test("tab-milestones").click();
  await test("tab-chat").click();
  await expect(test("input-plan-chat")).toHaveValue("Check my deposit amount");
  await test("button-send-plan-chat").click();
  await test("chat-message-1").waitFor();
  await page.reload();
  await expect(test("chat-message-0")).toContainText("Check my deposit amount");
  await expect(test("chat-message-1")).toContainText("Live AI is unavailable");
  await snapshot("note");
  await page.goBack();
  await test("card-plan-" + id).waitFor();
  assert.equal((await get("/api/plans")).length, 1);
  console.log("PASS new project, reload detail and Back to the same record");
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
