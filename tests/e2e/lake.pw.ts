import { test, expect } from "@playwright/test";
import assert from "node:assert/strict";
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: "block" });
test("lake, two views, eight dimensions, kitchen, machine practice and budget", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(120000);
  const origin = new URL(baseURL!).origin;
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  const user = {
    id: "qa",
    firstName: "Reil",
    onboardingCompleted: true,
    email: "qa@example.invalid",
  };
  const logs: unknown[] = [],
    sessions: Record<string, unknown>[] = [],
    ack: Record<string, unknown>[] = [],
    reads: Record<string, unknown>[] = [],
    hidden: string[] = [];
  await page.addInitScript(() => {
    localStorage.setItem("dw_terms_accepted", "true");
    localStorage.setItem("dw_splash_shown", "true");
  });
  await page.clock.setFixedTime(new Date("2026-08-19T07:24:00"));
  await page.route("**/*", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== origin) return route.abort();
    if (!url.pathname.startsWith("/api/")) return route.continue();
    const p = url.pathname.slice(4);
    const sources: Record<string, unknown> = {
      "/csrf-token": { token: "local-test" },
      "/body-scan/availability": { available: true },
      "/health-metrics": [],
      "/auth/me": { user },
      "/finance/budgets": [{ userId: "qa", category: "Dinner", monthlyLimit: 300, spent: 98 }],
      "/meal-logs": logs,
      "/workout-sessions": sessions,
      "/recovery/support": { revision: 0, cue: "reset", briefing: "standard", feedback: null },
      "/feed/interactions": { ownerId: user.id, dismissedIds: hidden },
      "/operating-cycle/agenda": {
        items: [
          {
            id: "a",
            kind: "event",
            title: "Leave for work",
            start: "2026-08-19T08:00:00",
            end: "2026-08-19T08:50:00",
          },
          {
            id: "b",
            kind: "event",
            title: "Team meeting",
            start: "2026-08-19T09:00:00",
            end: "2026-08-19T10:00:00",
          },
        ],
      },
    };
    let data = sources[p];
    if (req.method() !== "GET") {
      const respond = () => {
        const body = () => req.postDataJSON();
        if (p === "/feed/interactions") {
          hidden.push(body().contentId);
          return { ownerId: user.id, dismissedId: body().contentId };
        }
        if (p === "/meal-logs") {
          logs.unshift({ userId: "qa", id: "L", loggedAt: "2026-08-19T07:23:00", ...body() });
          return logs[0];
        }
        if (p === "/workout-sessions") {
          sessions.push({ ...body(), userId: "qa", id: "S", startedAt: "2026-08-19T07:23:00" });
          return sessions[0];
        }
        if (p === "/workout-sessions/S") {
          Object.assign(sessions[0], body());
          return sessions[0];
        }
        if (p.startsWith("/workout-sessions/S/steps")) {
          ack.push(body());
          return body();
        }
        if (p === "/chat/smart") {
          return { response: "Here is a monthly budget preview." };
        }
        if (p === "/visual-reading") {
          reads.push(body());
          return { text: "seated chest press" };
        }

        return data;
      };
      data = respond();
    }
    return route.fulfill({
      status: data === undefined ? 404 : 200,
      json: data ?? { error: "Fixture unavailable" },
    });
  });
  const click = async (text: string) => page.getByText(text, { exact: true }).first().click();
  const input = async (text: string, val: string) =>
    page.getByLabel(text, { exact: true }).first().fill(val);
  const see = async (str: string) =>
    expect(page.getByText(str, { exact: false }).first()).toBeVisible();
  const go = async (path: string) => {
    await page.goto(path);
    await expect(page.locator(".dw-scene,.dw-chat").first()).toBeVisible();
  };
  const snap = async (name: string) => {
    const body = page.locator(".dw-scroll,.dw-chat").first();
    await expect(body).toBeVisible();
    expect(
      await body.evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
      name + " should fit"
    ).toBe(true);
  };
  await go("/command-center");
  await see("36 min");
  await click("Discover");
  await expect(page.getByTestId("discover-rail")).toBeVisible();
  const dismiss = page.getByRole("button", { name: /^Dismiss / }).first();
  const before = await dismiss.getAttribute("aria-label");
  await dismiss.click();
  await expect(dismiss).not.toHaveAttribute("aria-label", before!);
  await expect.poll(() => hidden.length).toBe(1);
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
  await click("Physical");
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
  await see("Meal logged");
  await go("/wellness/nutrition");
  await page.getByPlaceholder("e.g. soy lecithin").fill("banana");
  await see("1 matching");
  await snap("nutrition");
  await go("/wellness/groceries");
  await page.getByPlaceholder("Apples, rice…").fill("soy milk");
  await click("Add to list");
  await see("Allergy");
  assert.equal(logs.length, 1);
  await click("Compare two products");
  await page.locator("textarea").first().fill("whey, almond flour");
  await see("Allergy");
  await click("Product 2");
  await page.locator("textarea").first().fill("water, oats");
  await snap("comparison");

  await go("/wellness/workouts");
  await click("Show DW a machine");
  await page.locator("input[type=file]").setInputFiles("client/public/icon-192.png");
  await see("Send photo to DW");
  assert.equal(reads.length, 0);
  await click("Send photo to DW");
  await click("Use this reading");
  assert.equal(reads.length, 1);
  assert.equal(reads[0].consent, true);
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
  await see("Your progress");
  assert.equal(ack.length, 1);
  assert.equal(ack[0].repsPerSet, "[8]");
  assert.equal(ack[0].weightPerSet, "[13.61]");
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
  await snap("budget");
  await click("Chats");
  await page.getByPlaceholder("Search chats").fill("first home");
  await see("Help me budget for my first home");
  await snap("search");

  await page.goto("/home/tools");
  await page.getByLabel("Return to lake home").click();
  await expect(page.getByTestId("home-lake-scene")).toBeVisible();
  expect(errors).toEqual([]);
});
