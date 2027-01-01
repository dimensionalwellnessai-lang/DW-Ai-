// Compiled user-journey acceptance. The server's test clock is injected only
// into an isolated process. All application reads and writes use real routes.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, lstat, rename } from "node:fs/promises";
import { join } from "node:path";
import { chromium, expect } from "@playwright/test";

const origin = new URL(process.env.DWAI_HTTP_ORIGIN ?? "http://localhost:55470");
const database = new URL(process.env.DATABASE_URL ?? "postgres://invalid");
const clockFile = process.env.DWAI_DAY_CLOCK_FILE ?? "";
if (process.env.DWAI_DISPOSABLE_DB !== "YES" || origin.protocol !== "http:" ||
    !["localhost", "127.0.0.1"].includes(origin.hostname) ||
    !["localhost", "127.0.0.1"].includes(database.hostname) || database.username !== "dwai_test" ||
    !/^\/dwai_[a-z0-9_]+$/.test(database.pathname) ||
    !/^\/tmp\/dwai-day\.[\w-]+\/clock$/.test(clockFile) || !(await lstat(clockFile)).isFile()) {
  throw new Error("An isolated local test database, origin and clock are required.");
}

const browser = await chromium.launch({
  ...(process.env.DWAI_CHROMIUM_PATH ? { executablePath: process.env.DWAI_CHROMIUM_PATH } : {}),
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});
const phone = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true, hasTouch: true, timezoneId: "America/Los_Angeles",
  colorScheme: "dark", reducedMotion: "reduce", serviceWorkers: "block",
  extraHTTPHeaders: { "x-forwarded-proto": "https" },
});
await phone.route(/^https?:/, route => new URL(route.request().url()).origin === origin.origin ? route.continue() : route.abort());
// Deny video without requesting hardware or sending frames anywhere.
await phone.addInitScript(() => {
  if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => {
    throw new DOMException("Permission denied in the acceptance fixture.", "NotAllowedError");
  };
});
const page = await phone.newPage();
page.setDefaultTimeout(18000);
const uncaught = [];
page.on("pageerror", error => uncaught.push(error.name));
const headings = name => page.getByRole("heading", { name, exact: true });
const buttons = name => page.getByRole("button", { name, exact: true });
const links = name => page.getByRole("link", { name, exact: true });
const dialog = page.getByRole("dialog", { name: "Do It With DW" });
const visible = locator => locator.waitFor({ state: "visible" });
const fixtureDay = "2026-12-30";
const time = (hour, date = fixtureDay) => new Date(date + "T" + hour + ":00-08:00");
const workoutTitle = "Supported workout with DW";
const workTitle = "Send the workshop outline";
let stage = "first use";
const output = process.env.DWAI_DAY_SCREEN_DIR;

async function capture(name) {
  if (!output) return;
  await mkdir(output, { recursive: true });
  await page.screenshot({ path: join(output, name + ".png"), animations: "disabled", caret: "hide" });
}
async function setClock(hour, date) {
  const clock = time(hour, date);
  await writeFile(clockFile + ".next", String(clock.getTime()));
  await rename(clockFile + ".next", clockFile);
  await page.clock.setFixedTime(clock);
}
async function api(path, method = "GET", body) {
  const out = await page.evaluate(async ({ path, method, body }) => {
    const response = await fetch(path, {
      method,
      credentials: "include",
      ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    return { status: response.status, data: await response.json() };
  }, { path, method, body });
  assert.ok(out.status >= 200 && out.status < 300, method + " " + path.split("?")[0] + " returned " + out.status);
  return out.data;
}
async function nav(name, path) {
  if(await page.getByTestId("home-lake-scene").count()){
    if(name==="calendar") await page.getByRole("link",{name:/^Today/}).first().tap();
    else {
      await buttons("Open menu").tap();
      await page.getByText("Main screens",{exact:true}).first().tap();
      await page.getByText("My Life",{exact:true}).first().tap();
    }
    await page.waitForURL(url => url.pathname === path);
    return;
  }
  if (name === "calendar" && await page.getByTestId("page-day-start").count()) {
    await buttons("Back to Calendar").tap();
    await page.waitForURL(url => url.pathname === path);
    return;
  }
  await page.getByTestId("nav-" + name).tap();
  await page.waitForURL(url => url.pathname === path);
  assert.equal(await page.getByTestId("nav-" + name).getAttribute("aria-current"), "page");
}
async function calendarView(value) {
  await page.getByTestId("calendar-view-" + value).tap();
  await page.waitForURL(url => url.pathname === "/calendar" && url.searchParams.get("view") === value);
}
async function event(title) {
  await buttons("Open event: " + title).tap();
  await visible(headings(title));
}

async function showHomeCard(id) {
  const card = page.locator('article[data-kind="'+id+'"]');
  await card.waitFor({ state: "attached" });
  const next = buttons("Next card: For you");
  if (await next.count() === 0) return;
  await page.getByRole("group", { name: "For you cards" }).press("Home");
  for (let attempt = 0; attempt < 12; attempt++) {
    if (await card.evaluate(element => element.closest('[aria-roledescription="slide"]')?.getAttribute("aria-hidden") === "false")) return;
    if (await next.getAttribute("aria-disabled") === "true") break;
    await next.tap();
  }
  throw new Error("Could not bring the expected Home card into focus.");
}

try {
  await setClock("07:10");
  await page.goto(origin.origin + "/login");
  await page.getByTestId("checkbox-first-time-terms").tap();
  await page.getByTestId("button-accept-terms").tap();
  await page.getByTestId("tab-register").tap();
  await page.getByTestId("input-register-email").fill("maya-day-" + randomUUID().slice(0, 8) + "@example.test");
  await page.getByTestId("input-register-password").fill("Fictional-preview-pass-42!");
  await page.getByTestId("input-register-confirm").fill("Fictional-preview-pass-42!");
  await page.getByTestId("checkbox-terms").tap();
  await page.getByTestId("button-register").tap();
  await page.waitForURL(/voice-onboarding/);
  await page.getByTestId("value-preview-skip").or(page.getByTestId("button-skip-onboarding")).first().tap();
  await page.waitForURL(/command-center/);
  await visible(page.getByTestId("text-greeting"));
  assert.deepEqual(await api("/api/calendar"), []);

  stage = "morning planning";
  const work = await api("/api/tasks", "POST", { title: workTitle, scheduledStart: time("09:00").toISOString(), scheduledEnd: time("09:45").toISOString() });
  await api("/api/calendar", "POST", { title: "Clear the kitchen counter", startTime: time("12:30").toISOString(), endTime: time("12:45").toISOString(), eventType: "event" });
  await api("/api/calendar", "POST", { title: "Start with water and a short walk", startTime: time("07:30").toISOString(), endTime: time("08:00").toISOString(), eventType: "event" });
  await api("/api/calendar", "POST", { title: "Library notes", startTime: time("08:00", "2026-12-31").toISOString(), endTime: time("08:25", "2026-12-31").toISOString(), eventType: "event" });
  const workPlan = await api("/api/plans", "POST", { name: "Prepare the library workshop" });
  await api("/api/plans/" + encodeURIComponent(workPlan.id) + "/milestones", "POST", { title: "Send the first draft", dueDate: "2026-12-31", order: 0 });
  await page.reload();
  await showHomeCard("transition");
  await visible(page.locator('article[data-kind="transition"]').getByText("Start with water and a short walk",{exact:true}));
  await capture("01-morning-home");

  await nav("calendar", "/calendar");
  await visible(headings("Calendar"));
  await page.getByTestId("calendar-view-agenda").focus();
  for (const view of ["day","week","month","events","agenda"]) {
    await page.keyboard.press("ArrowRight");
    const tab = page.getByTestId("calendar-view-" + view);
    await page.waitForURL(url => url.pathname === "/calendar" && url.searchParams.get("view") === view);
    assert.equal(await tab.getAttribute("aria-selected"), "true");
    assert.equal(await tab.evaluate(node => node === document.activeElement),true);
    assert.equal(await page.getByRole("tab").count(), 5);
  }
  await buttons("Back to Home").tap();
  await visible(page.getByTestId("home-calendar"));
  await nav("calendar","/calendar");
  await buttons("Add event").tap();
  const composer = page.getByRole("dialog", { name: "Add event" });
  await composer.getByLabel("Title", { exact: true }).fill(workoutTitle);
  await composer.getByLabel("Activity type").selectOption("workout");
  await composer.getByLabel("Start time", { exact: true }).fill("18:00");
  await composer.getByLabel("End time", { exact: true }).fill("18:25");
  await composer.getByLabel("Notes and steps for DW").fill("Supported mini squat · 1 × 6\nPause, check how you feel, then stretch gently.");
  await composer.getByRole("button", { name: "Save event", exact: true }).tap();
  await visible(headings(workoutTitle));
  const owned = (await api("/api/calendar")).find(row => row.title === workoutTitle);
  assert.ok(owned?.id);
  await buttons("Back to Calendar").tap();
  await visible(buttons("Open event: " + workoutTitle));
  await capture("02-plan-calendar");
  await phone.setOffline(true);
  await visible(page.getByTestId("connection-status"));
  await buttons("Add event").tap();
  await composer.getByLabel("Title", { exact: true }).fill("Offline draft only");
  await composer.getByRole("button", { name: "Save event", exact: true }).tap();
  await visible(composer.getByRole("alert"));
  await phone.setOffline(false);
  await page.getByTestId("connection-status").waitFor({ state: "hidden" });
  await composer.getByRole("button", { name: "Close", exact: true }).tap();
  assert.equal((await api("/api/calendar")).some(row => row.title === "Offline draft only"), false);

  stage = "work and explicit outcome";
  await setClock("09:15");
  await page.goto(origin.origin + "/tasks?selected=" + encodeURIComponent(work.id));
  const card = page.getByTestId("card-task-" + work.id);
  await card.getByRole("button", { name: "Complete " + workTitle }).tap();
  await visible(card.getByRole("button", { name: "Reopen " + workTitle }));
  assert.equal((await api("/api/tasks")).find(task => task.id === work.id)?.isCompleted, true);

  stage = "missed item and low energy";
  await setClock("15:10");
  await page.goto(origin.origin + "/calendar?view=agenda");
  await links("Adjust today").tap();
  await visible(headings("Adjust today"));
  await page.getByLabel("Missed activity", { exact: true }).check();
  await page.getByLabel("Low energy", { exact: true }).check();
  await buttons("Review my remaining day").tap();
  const adjustment = page.getByRole("region", { name: "Adjusted day suggestion" });
  await visible(adjustment.getByText("Take a brief reset at your own pace."));
  assert.equal(await adjustment.getByRole("link", { name: workoutTitle }).getAttribute("href").then(url => new URL(url, origin).searchParams.get("selected")), owned.id);
  await capture("03-adapt-low-energy");
  await adjustment.getByRole("link", { name: workoutTitle }).tap();
  await visible(headings(workoutTitle));
  await buttons("Back to Today").tap();
  await visible(adjustment.getByText("Take a brief reset at your own pace."));
  assert.equal(await page.getByLabel("Missed activity", { exact: true }).isChecked(), true);
  assert.equal((await api("/api/calendar")).filter(row => row.id === owned.id).length, 1);

  stage = "exact Calendar drill-in returns to filtered position";
  for (let i = 1; i <= 16; i++) {
    const hour = (7 + i).toString().padStart(2, "0");
    await api("/api/calendar", "POST", {
      title: "Training note " + i,
      startTime: time(hour + ":40", "2026-12-31").toISOString(),
      endTime: time(hour + ":55", "2026-12-31").toISOString(),
      eventType: "learning",
    });
  }
  await nav("calendar", "/calendar");
  await calendarView("events");
  await page.getByRole("searchbox", { name: "Search calendar events" }).fill("Training note");
  await buttons("Open event: Training note 12").scrollIntoViewIfNeeded();
  const position = await page.getByRole("tabpanel").evaluate(element => element.scrollTop);
  assert.ok(position > 200, "Calendar fixture did not reach a meaningful scroll position");
  await event("Training note 12");
  await buttons("Back to Calendar").tap();
  await visible(buttons("Open event: Training note 12"));
  assert.equal(await page.getByRole("searchbox", { name: "Search calendar events" }).inputValue(), "Training note");
  assert.ok(Math.abs(await page.getByRole("tabpanel").evaluate(element => element.scrollTop) - position) < 8, "Calendar scroll did not return to the event’s origin");

  stage = "workout, media denial, pause and resume";
  await setClock("17:50");
  await calendarView("agenda");
  await event(workoutTitle);
  await links("Talk to DW about this event").tap();
  await page.waitForURL(url => url.pathname === "/talk");
  await visible(page.getByTestId("dw-calendar-context"));
  assert.match(await page.getByTestId("input-talk-message").inputValue(), /Supported workout with DW/);
  await capture("04-dw-context");
  await buttons("Choose support").tap();
  await page.getByRole("dialog", { name: "How would you like DW to help?" }).getByRole("button", {name: "Do it with me", exact: true}).tap();
  await visible(dialog.getByRole("heading", { name: workoutTitle, exact: true }));
  await dialog.getByRole("button",{name:"Close",exact:true}).tap();
  await dialog.waitFor({ state: "hidden" });
  assert.match(await page.getByTestId("input-talk-message").inputValue(), /Supported workout with DW/);
  await buttons("Back to activity").tap();
  await visible(headings(workoutTitle));
  await buttons("Do this with DW").tap();
  await dialog.getByRole("button", { name: "Start this activity", exact: true }).tap();
  await visible(dialog.getByText(/Step 1 of /));
  await dialog.getByRole("button", { name: "Done with this step", exact: true }).tap();
  await visible(dialog.getByText(/Step 2 of /));
  await dialog.getByText("Commands and help", { exact: true }).tap();
  await dialog.getByRole("button", { name: "Open camera mirror" }).tap();
  await visible(dialog.getByText(/Camera permission|Camera access|camera could not|Camera unavailable/i));
  await dialog.getByRole("button", { name: "Continue later", exact: true }).tap();
  await dialog.waitFor({ state: "hidden" });
  assert.equal((await api("/api/life-os/together")).session.index, 1);

  stage="move the paused activity without losing its source";
  await buttons("Edit event").tap();
  const edit = page.getByRole("dialog",{name:"Edit event"});
  await expect(edit.getByRole("heading", {name:"Edit event"})).toBeFocused();
  await capture("edit-before-keyboard");
  await page.keyboard.press("Tab");
  await expect(edit.getByLabel("Title",{exact:true})).toBeFocused();
  await edit.getByLabel("Start time",{exact:true}).fill("18:15");
  await edit.getByLabel("End time",{exact:true}).fill("18:40");
  await edit.getByRole("button",{name:"Save event",exact:true}).tap();
  await edit.waitFor({state:"hidden"});
  const moved = (await api("/api/calendar")).filter(row=>row.title===workoutTitle);
  assert.equal(moved.length,1);
  assert.equal(moved[0].id,owned.id);
  assert.equal(Date.parse(moved[0].startTime),+time("18:15"));
  assert.equal((await api("/api/life-os/together")).session.index,1);
  await setClock("18:20");
  await page.goto(origin.origin + "/");
  await page.waitForURL(/command-center/);
  await showHomeCard("resume");
  await page.locator('article[data-kind="resume"] button.dw-feature').tap();
  await visible(dialog.getByText(/Step 2 of /));
  await capture("05-resume-same-step");
  await dialog.getByRole("button", { name: "I finished", exact: true }).tap();
  await visible(dialog.getByText("Saved: Reported complete", { exact: true }));
  await dialog.getByRole("button",{name:"Close",exact:true}).tap();
  await dialog.waitFor({ state: "hidden" });
  assert.equal((await api("/api/life-os/together/calendar-outcomes")).filter(row => row.status === "completed").length, 1);
  const workouts=(await api("/api/workout-sessions")).filter(row=>row.title===workoutTitle);
  assert.equal(workouts.length,1);
  assert.equal(workouts[0].status,"completed");
  assert.equal((await api("/api/workout-sessions/analytics")).totalSessions,1);
  const today = await api("/api/operating-cycle/agenda?date=" + fixtureDay + "&timezone=America%2FLos_Angeles");
  assert.equal(today.items.find(row => row.calendarEventId === owned.id)?.completed, true);
  const projection = await api("/api/transitions");
  assert.notEqual(projection.now?.sourceId, owned.id, "Finished workout was still promoted as current");

  stage = "review, quiet and next day";
  await nav("shortcuts", "/my-life");
  await page.getByTestId("master-plan-view-review").tap();
  const outcome = page.getByTestId("guided-calendar-week").getByRole("listitem").filter({ hasText: workoutTitle });
  await visible(outcome.getByText(/Reported complete/));
  assert.equal(await outcome.count(), 1);
  await capture("06-one-weekly-outcome");
  await outcome.getByRole("link", { name: workoutTitle }).tap();
  await visible(headings(workoutTitle));
  await visible(page.getByRole("status").filter({ hasText: "Reported complete" }));
  await buttons("Back to My Life").tap();
  await visible(outcome);
  const reflection = page.getByRole("link", { name: /What worked for you/ });
  assert.equal(await reflection.getAttribute("href"),"/weekly-review");
  await reflection.tap();
  await visible(headings("Weekly Review"));
  const thoughts = page.getByRole("textbox",{name:/What helped you make time/});
  await visible(thoughts);
  await page.getByTestId("guided-calendar-week").getByRole("listitem").filter({hasText: workoutTitle}).waitFor();
  await thoughts.fill("I moved the session and kept it short.");
  await capture("08-weekly-reflection");
  await buttons("Continue in chat").tap();
  await visible(page.getByTestId("input-talk-message"));
  await page.waitForFunction(()=> document.querySelector('[data-testid="input-talk-message"]')?.value.includes("kept it short"));
  assert.ok(!page.url().includes("kept"));
  await buttons("Back").tap();
  await visible(headings("Weekly Review"));
  await page.getByTestId("button-back").tap();
  await visible(outcome);
  assert.equal(await outcome.count(), 1);
  await page.goto(origin.origin + "/my-plan?view=health");
  await page.getByText("Support preferences & quiet mode", { exact: true }).first().tap();
  await page.getByLabel("Quiet mode until I turn it off").check();
  await buttons("Save my preferences").tap();
  await page.waitForFunction(async () => (await (await fetch("/api/recovery/support")).json()).interaction.quiet.enabled);
  await setClock("07:35", "2026-12-31");
  await page.goto(origin.origin + "/day/start");
  await visible(headings("Good morning"));
  await visible(links(/Library notes/));
  assert.equal((await api("/api/life-os/together/calendar-outcomes")).filter(row => row.status === "completed").length, 1);
  await visible(links(/Quiet mode is on/));
  await capture("07-next-morning");
  await phone.setOffline(true);
  await visible(page.getByTestId("connection-status"));
  await phone.setOffline(false);
  await page.getByTestId("connection-status").waitFor({ state: "hidden" });
  assert.ok((await api("/api/recovery/support")).interaction.quiet.enabled);
  stage="Becoming Me across missed days";
  const say=async message=>api("/api/chat/smart","POST",{message,conversationHistory:[]});
  await say("I'm ready to talk");
  await say("Start my 90-day transformation");
  const learn=async()=>{await page.goto(origin.origin+"/my-plan?view=learning");await visible(page.getByTestId("transformation-entry-plan"))};
  await learn();await buttons("Practice here ›").tap();
  const level=page.getByLabel("How much help today?");
  await page.waitForFunction(() => document.activeElement?.tagName === "SELECT" && document.activeElement.closest(".dw-plan-step"));
  await visible(page.getByText(/putting my keys by the door/));
  await level.selectOption("I know the basics");await visible(page.getByText("Start with a situation you know.",{exact:true}));
  await level.selectOption("Give me a challenge");await page.getByRole("textbox",{name:"My notes",exact:true}).fill("I make my lunch after dinner");
  await buttons("Reflect on what happened").tap();await capture("09-lesson");
  await page.waitForFunction(() => document.activeElement?.matches(".dw-plan-step strong"));
  await buttons("Clear this draft").tap();
  await buttons("Keep draft").tap();
  assert.equal(await page.getByRole("textbox",{name:"My notes",exact:true}).inputValue(),"I make my lunch after dinner");
  await say("Pause my journey");
  await setClock("08:05","2027-01-04");await learn();
  assert.equal((await api("/api/transformation")).status,"paused");
  await say("Resume my journey");await learn();
  await visible(page.getByText(/You left off here on/));
  assert.equal(await page.getByRole("textbox",{name:"My notes",exact:true}).inputValue(),"I make my lunch after dinner");
  assert.equal(await level.inputValue(),"Give me a challenge");
  await capture("10-resume");
  assert.equal((await api("/api/transformation")).completedDays,0);
  await say("I completed day 1");await say("I completed day 1");
  const actual=await api("/api/transformation");assert.equal(actual.completedDays,1);assert.equal(actual.lesson.day,2);
  await learn();await buttons("Practice here ›").tap();assert.equal(await page.getByRole("textbox",{name:"My notes",exact:true}).inputValue(),"");
  await capture("11-next-lesson");
  console.log("PASS learning pace, private notes, pause, missed days, resume and explicit completion once");
  assert.equal(uncaught.length, 0, "Unexpected browser errors");
  console.log("PASS: one fictional day plus the next morning, using recorded state and the compiled mobile app.");
} catch (error) {
  console.error("DAY WALKTHROUGH FAILED AT " + stage);
  if (output) await capture("debug-" + stage.replace(/[^a-z]+/g, "-")).catch(() => {});
  throw error;
} finally {
  await browser.close();
}
