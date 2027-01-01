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
import pg from "pg";
import { randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
const db = new pg.Client({ connectionString: database.href });
const password = "SyntheticOnlyPassw0rd!";
const api = async (path, method = "GET", data) =>
  page.evaluate(
    async ([url, method, data]) => {
      const response = await fetch("/api/" + url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: data ? JSON.stringify(data) : undefined,
      });
      return { status: response.status, content: await response.json() };
    },
    [path, method, data]
  );
const account = async (email) => {
  const record = await api("auth/register", "POST", { email, password });
  assert.ok([200, 201].includes(record.status), "registration");
  return record.content.user.id;
};
const login = async (email) => {
  await test("input-login-email").fill(email);
  await test("input-login-password").fill(password);
  await test("button-login").click();
};
const sends = [];
let stage = "welcome";
try {
  await db.connect();
  await context.route(/^https?:/, localOnly);
  page.setDefaultTimeout(9500);
  page.on("pageerror", () => errors.push("pageerror"));
  page.on("request", (req) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method())) sends.push(new URL(req.url()).pathname);
  });
  await page.goto("/account/delete");
  await test("checkbox-first-time-terms").click();
  await test("button-accept-terms").click();
  await button("Sign in").click();
  await page.waitForURL(/login\?returnTo=/);
  assert.equal(new URL(page.url()).searchParams.get("returnTo"), "/account/delete");
  const sender = randomUUID() + "@example.test";
  const id = await account(sender);
  await page.goto("/account/delete");
  await test("button-export-data").waitFor();
  await page.setViewportSize({ width: 320, height: 690 });
  await fits("button, summary");
  await page.locator("summary").first().click();
  await text("Your profile, conversations and preferences").waitFor();
  await page.locator("summary").first().click();
  await page.setViewportSize({ width: 390, height: 844 });
  await snapshot("01-direct");
  assert.equal(await test("button-delete-account-confirm").isDisabled(), true);
  await page.goto("/");
  await skip();
  await page.goto("/command-center");
  await test("home-ask-dw").waitFor();
  assert.equal((await test("home-ask-dw").innerText()).trim(), "Ask DW…");
  stage = "direct voice local fallback";
  const budgetStart = "I just got paid $1,200. Help me budget until my next check";
  const voiceLink = "/voice?action=voice&source=widget&autoVoice=1&from=day-start";
  await page.goto(voiceLink);
  await page.getByText(/Local replies only. Live voice is off/).waitFor();
  await expect(test("input-voice-text")).toHaveAttribute("placeholder", "Ask DW…");
  assert.equal(await test("button-mic-orb").count(), 0);
  await test("input-voice-text").fill(budgetStart);
  await test("button-voice-send").click();
  await page.getByText(/still available until your next check/).waitFor();
  await snapshot("06-voice-local");
  await test("button-voice-back").click();
  await test("page-day-start").waitFor();
  assert.equal(sends.filter((x) => /^\/api\/(tts|transcribe|realtime)/.test(x)).length, 0);
  console.log("PASS local voice fallback, typed budget reply, back to Today and no audio requests");

  // Separate feature fixture. Exercise the browser event handlers without a
  // microphone, speech service, transcript upload, model or audio provider.
  stage = "synthetic browser speech controls";
  const voicePage = await context.newPage();
  voicePage.setDefaultTimeout(7200);
  voicePage.on("pageerror", () => errors.push("voice pageerror"));
  let privateCalls = 0;
  await voicePage.route(baseURL + "/api/ai/status", (r) =>
    r.fulfill({ json: { conversationLocalOnly: false, openai: { configured: true } } })
  );
  await voicePage.route(/\/api\/(chat|tts|transcribe|realtime)(?:[/?]|$)/, (r) => {
    privateCalls++;
    return r.abort();
  });
  await voicePage.addInitScript(() => {
    window.testMic = { starts: 0, aborts: 0 };
    class Recognition {
      start() {
        window.testMic.starts++;
        window.testMic.device = this;
        this.onstart?.();
      }
      abort() {
        window.testMic.aborts++;
      }
    }
    Object.defineProperty(window, "SpeechRecognition", { value: Recognition, configurable: true });
  });
  await voicePage.goto(voiceLink);
  const mic = voicePage.getByTestId("button-mic-orb");
  const repeat = voicePage.getByLabel("Listen again after each reply");
  const counts = () => voicePage.evaluate(() => [window.testMic.starts, window.testMic.aborts]);
  await mic.waitFor();
  await expect(repeat).not.toBeChecked();
  // Exceed the old 400 ms deep-link startup delay.
  await voicePage.waitForTimeout(750);
  assert.deepEqual(await counts(), [0, 0]);
  await repeat.check();
  assert.deepEqual(await counts(), [0, 0]);
  await mic.click();
  await expect(mic).toHaveAttribute("aria-label", "Stop listening");
  await voicePage.evaluate(() => {
    const device = window.testMic.device;
    const done = device.onend;
    device.onresult({
      results: [{ isFinal: true, 0: { transcript: "cancelled synthetic text" } }],
    });
    window.dispatchEvent(new Event("dwai:interrupt-media"));
    done();
  });
  await expect(repeat).not.toBeChecked();
  await expect(mic).toHaveAttribute("aria-label", "Start listening");
  assert.deepEqual(await counts(), [1, 1]);
  await mic.click();
  await voicePage.getByTestId("button-toggle-input-mode").click();
  assert.deepEqual(await counts(), [2, 2]);
  await voicePage.getByTestId("button-toggle-input-mode").click();
  await mic.click();
  await voicePage.evaluate(() => window.testMic.device.onerror({ error: "not-allowed" }));
  await voicePage.getByText(/Microphone access is unavailable/).waitFor();
  await expect(voicePage.getByTestId("input-voice-text")).toBeVisible();
  assert.deepEqual(await counts(), [3, 3]);
  await voicePage.getByTestId("button-toggle-input-mode").click();
  await repeat.check();
  await mic.click();
  await voicePage.evaluate(() => {
    const device = window.testMic.device;
    const done = device.onend;
    device.onresult({ results: [{ isFinal: true, 0: { transcript: "DW, stop listening." } }] });
    done();
  });
  await expect(repeat).not.toBeChecked();
  await expect(mic).toHaveAttribute("aria-label", "Start listening");
  await voicePage.getByText(/Listening stopped/).waitFor();
  assert.deepEqual(await counts(), [4, 4]);
  await mic.click();
  await voicePage.getByTestId("button-voice-back").click();
  await voicePage.getByTestId("page-day-start").waitFor();
  assert.deepEqual(await counts(), [5, 5]);
  assert.equal(privateCalls, 0);
  await voicePage.close();
  console.log(
    "PASS synthetic recognition: no URL start, opt-in alone does not start, interruption, late callback, keyboard, denied mic, spoken stop, exit and zero transcript sends"
  );
  await page.goto("/command-center");
  stage = "Ask DW";
  await test("home-ask-dw").tap();
  await test("input-talk-message").waitFor();
  await page
    .getByText(/Local replies only/)
    .first()
    .waitFor();
  const say = async (message) => {
    const ready = page.waitForResponse(
      (r) => new URL(r.url()).pathname === "/api/chat/smart" && r.request().method() === "POST"
    );
    await test("input-talk-message").fill(message);
    await test("button-send-talk").tap();
    const reply = await ready;
    assert.equal(reply.status(), 200);
    const data = await reply.json();
    assert.deepEqual(data.actionsTaken, []);
    assert.ok(!data.action);
    const excerpt = data.response.replaceAll("**", "").split("\n")[0];
    await page.getByText(excerpt, { exact: false }).last().waitFor();
    return data.response;
  };
  const start = sends.length;
  stage = "payday";
  const payday = "I just got paid $1,200. Help me budget until my next check";
  assert.match(await say(payday), /still available/);
  assert.match(await say("I have $1,200 left."), /come out/);
  assert.match(await say("The bus doesn’t cost $12."), /if anything/);
  await snapshot("02-check");
  assert.match(await say("$8"), /1,192/);
  await snapshot("03-confirm");
  stage = "prior flow";
  await button("New chat").tap();
  const open =
    "I understand how budgets work, but I need help applying it. I have $40 until Friday.";
  assert.match(await say(open), /come out/);
  assert.match(await say("$12 has to go toward the bus to work."), /28/);
  assert.match(await say("The bus doesn’t cost $12."), /if anything/);
  assert.match(await say("The bus costs $6."), /34/);
  for (const unsafe of [
    "What if the bus costs $12?",
    "“The bus costs $12.”",
    "$12 or $20 for the bus.",
  ]) {
    await button("New chat").tap();
    assert.match(await say(open), /come out/);
    assert.doesNotMatch(await say(unsafe), /\$|leaves|left/);
  }
  await button("New chat").tap();
  assert.match(await say(open), /come out/);
  assert.doesNotMatch(await say("Stop. Just listen."), /\$|leaves|left/);
  assert.doesNotMatch(await say("The bus costs $12."), /\$|leaves|left/);
  assert.equal(
    sends
      .slice(start)
      .some((x) => /finance|payment|expense|budget|transaction|accountability\/partner/.test(x)),
    false
  );
  console.log(
    "PASS Home → Ask DW, payday, correction, ordinary fare, stop and uncertainty without money actions"
  );
  stage = "calendar";
  await page.goto("/calendar/month?date=2027-02-03");
  await page.waitForURL(/\/calendar\?.*view=month/);
  for (const view of ["month", "week", "day", "agenda", "events"]) {
    const tab = test("calendar-view-" + view);
    await tab.tap();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    assert.equal(new URL(page.url()).pathname, "/calendar");
    assert.equal(new URL(page.url()).searchParams.get("date"), "2027-02-03");
  }
  await page.goto("/calendar/manage");
  await page.waitForURL(/calendar\/manage/);
  await test("button-csv-import").tap();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await button("Back to calendar").click();
  await test("calendar-view-nav").waitFor();
  await page.goto("/home");
  await test("home-ask-dw").waitFor();
  await find("calendar week", "Calendar · Week");
  await expect(test("calendar-view-week")).toHaveAttribute("aria-selected", "true");
  console.log(
    "PASS older Month link, five same-date Calendar views, Calendar tools, Home alias and search"
  );
  stage = "unavailable billing";
  await page.goto("/checkout?plan=unknown&from=/subscription");
  await text("Choose a plan first").waitFor();
  assert.equal(await test("button-confirm-payment").count(), 0);
  await test("button-checkout-back").click();
  await expect(test("button-plan-lifetime")).toBeDisabled();
  await test("button-plan-premium").click();
  await text("DW Pro — Monthly").waitFor();
  await page.getByText(/Payments are unavailable here/).waitFor();
  await expect(test("button-confirm-payment")).toBeDisabled();
  await context.setOffline(true);
  await text("Reconnect to check your subscription.").waitFor();
  await expect(test("button-confirm-payment")).toBeDisabled();
  await context.setOffline(false);
  await page.getByText(/Payments are unavailable here/).waitFor();
  await test("button-checkout-back").click();
  await page.waitForURL(/subscription/);
  await page.goto("/upgrade?status=success");
  await page.getByText(/Payments are unavailable here/).waitFor();
  await expect(test("button-start-trial")).toBeDisabled();
  await test("button-other-plans-toggle").click();
  await snapshot("05-options");
  await test("button-continue-free").click();
  await test("home-ask-dw").waitFor();
  assert.equal(sends.filter((x) => x.includes("/billing/")).length, 0);
  console.log(
    "PASS unknown plan, monthly review, billing offline and unconfigured, free return, no billing writes"
  );
  stage = "private check-ins";
  const mood = { energyLevel: 3, moodLevel: 4 };
  assert.equal((await api("mood", "POST", { ...mood, notes: "Only for sender" })).status, 200);
  stage = "invite setup";
  const recipient = randomUUID() + "@example.test";
  const token = () => randomBytes(32).toString("hex");
  const declined = token(),
    accepted = token(),
    inviteUrl = (t) => "/accountability/accept-invite/" + t;
  const seed = (t) =>
    db.query(
      "insert into accountability_partners(requester_id,invited_email,invite_token) values($1,$2,$3)",
      [id, recipient, t]
    );
  const status = async (t) =>
    (await db.query("select status from accountability_partners where invite_token=$1", [t]))
      .rows[0]?.status;
  await seed(declined);
  await page.goto(inviteUrl(declined));
  await page.getByText("Couldn’t open this invitation").waitFor();
  assert.ok(!(await page.locator("body").innerText()).includes(recipient));
  assert.equal(await status(declined), "pending");
  await api("auth/logout", "POST", {});
  await page.goto("/login");
  const recipientId = await account(recipient);
  await api("auth/logout", "POST", {});
  stage = "invitation through login";
  await page.goto(inviteUrl(declined));
  await page.waitForURL(/login\?returnTo=/);
  await login(recipient);
  await button("Decline").waitFor();
  assert.equal(await status(declined), "pending");
  await snapshot("04-invite");
  await button("Decide later").click();
  await page.waitForURL((url) => !url.pathname.startsWith("/accountability/"));
  assert.equal(await status(declined), "pending");
  await page.goto(inviteUrl(declined));
  await button("Decline").click();
  await page.getByRole("heading", { name: "Invite declined" }).waitFor();
  assert.equal(await status(declined), "declined");
  await page.reload();
  await page.getByText("Couldn’t open this invitation").waitFor();
  await seed(accepted);
  await page.goto(inviteUrl(accepted));
  const receipt = page.waitForResponse(
    (r) => new URL(r.url()).pathname === "/api/accountability/partner/accept/" + accepted
  );
  await button("Accept").click();
  assert.ok(!(await (await receipt).text()).includes(accepted));
  await page.getByText("You're linked!").waitFor();
  assert.equal(await status(accepted), "active");
  await page.reload();
  await page.getByText("Couldn’t open this invitation").waitFor();
  console.log(
    "PASS signed-out invite return, wrong recipient, review, decline, accept and replay with no mail or sharing"
  );
  stage = "account export";
  const partner = await api("accountability/partner");
  assert.equal(partner.content.active.partnerEmail, sender);
  assert.ok(!JSON.stringify(partner.content).includes(accepted));
  assert.equal((await api("mood", "POST", { ...mood, userId: id })).status, 409);
  assert.equal((await api("mood", "POST", { ...mood, expectedOwner: id })).status, 409);
  assert.equal((await api("mood", "POST", {})).status, 400);
  assert.equal((await api("mood", "POST", { ...mood, notes: "Recipient check-in" })).status, 200);
  await page.goto("/account/delete");
  const download = page.waitForEvent("download");
  await test("button-export-data").click();
  const exported = JSON.parse(await readFile(await (await download).path(), "utf8"));
  assert.deepEqual(exported.exportStatus.unavailableSections, []);
  assert.equal(exported.exportStatus.complete, true);
  assert.deepEqual(
    exported["mood-logs"].map(({ userId, notes }) => [userId, notes]),
    [[recipientId, "Recipient check-in"]]
  );
  assert.ok(!JSON.stringify(exported).includes("Only for sender"));
  assert.ok(!JSON.stringify(exported).includes(accepted));
  console.log(
    "Export sections available",
    exported.exportStatus.availableSections.length,
    "unavailable",
    exported.exportStatus.unavailableSections
  );
  stage = "delete cancellation";
  await test("checkbox-confirm-delete").click();
  await test("button-delete-account-confirm").click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancel", exact: true }).click();
  assert.equal((await api("auth/me")).content.user.id, recipientId);
  assert.equal(await status(accepted), "active");
  stage = "offline deletion";
  await test("button-delete-account-confirm").click();
  await context.setOffline(true);
  await page.waitForFunction(() => !navigator.onLine);
  await button("Yes, Delete My Account").click();
  await page.getByText(/DW-ACCOUNT-DELETE/).waitFor();
  await context.setOffline(false);
  assert.equal((await api("auth/me")).content.user.id, recipientId);
  assert.equal(sends.filter((x) => x === "/api/auth/delete-account").length, 0);
  stage = "confirmed fictional account deletion";
  await test("checkbox-confirm-delete").click();
  await test("button-delete-account-confirm").click();
  const deleting = page.waitForResponse(
    (r) => new URL(r.url()).pathname === "/api/auth/delete-account"
  );
  await button("Yes, Delete My Account").click();
  assert.equal((await deleting).status(), 200);
  await page.waitForURL(/login/);
  assert.equal((await api("auth/me")).status, 401);
  assert.equal(await status(accepted), undefined);
  assert.equal(
    (await db.query("select id from mood_logs where user_id=$1", [recipientId])).rowCount,
    0
  );
  assert.equal((await db.query("select id from mood_logs where user_id=$1", [id])).rowCount, 1);
  assert.equal((await db.query("select id from users where id=$1", [id])).rows.length, 1);
  assert.equal(sends.filter((x) => x === "/api/auth/delete-account").length, 1);
  if (process.env.DWAI_ROUTE_TEST_LOG) {
    const log = await readFile(process.env.DWAI_ROUTE_TEST_LOG, "utf8");
    assert.ok(
      ![accepted, declined].some((t) => log.includes(t)),
      "invitation token in diagnostics"
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS export, cancellation, offline refusal, exactly one explicit deletion and partner retained"
  );
} catch (e) {
  console.error(
    "Journey stopped at",
    stage,
    "with",
    e.name,
    String(e.message)
      .replace(/[0-9a-f]{32,}/g, "[redacted]")
      .slice(0, 288)
  );
  process.exitCode = 1;
} finally {
  await browser.close();
  await db.end();
}
