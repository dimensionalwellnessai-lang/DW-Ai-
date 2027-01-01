import { afterEach, expect, it } from "vitest";
import { requestsBodyScan } from "./body-scan-intent";
import {
  clearBodyScanDraft,
  getBodyProfile,
  getBodyScanDraft,
  hasCompletedBodyScan,
  saveBodyProfile,
  saveBodyScanDraft,
  type BodyProfile,
} from "./guest-storage";

afterEach(() => localStorage.clear());

it("opens the local tool for explicit requests and leaves meditation requests in chat", () => {
  expect(requestsBodyScan("Body Scan")).toBe(true);
  expect(requestsBodyScan("DW, can we do a body scan?")).toBe(true);
  expect(requestsBodyScan("Open my body scan please")).toBe(true);
  expect(requestsBodyScan("Can we do a body scan meditation?")).toBe(false);
  expect(requestsBodyScan("I don't want to do a body scan")).toBe(false);
});

it("isolates body profiles, photos and drafts for known owners while preserving guest history", () => {
  const profile: BodyProfile = {
    currentState: "Fine", bodyGoal: "maintain", focusAreas: [], measurements: {},
    energyLevel: "stable", notes: "Guest notes", photos: [], updatedAt: 1,
  };
  saveBodyProfile(profile);
  saveBodyScanDraft({ notes: "Guest draft" });
  expect(getBodyProfile("one")).toBeNull();
  expect(getBodyScanDraft("one")).toBeNull();

  const photo = { id: "one-photo", pose: "front" as const, dataUrl: "synthetic", capturedAt: 1 };
  saveBodyProfile({ ...profile, notes: "One’s notes", photos: [photo] }, "one");
  saveBodyScanDraft({ notes: "One’s draft", photos: [photo] }, "one");
  expect(hasCompletedBodyScan("one")).toBe(true);
  expect(getBodyProfile("one")?.photos).toEqual([photo]);
  expect(getBodyScanDraft("one")?.notes).toBe("One’s draft");
  expect(hasCompletedBodyScan("two")).toBe(false);
  expect(getBodyProfile("two")).toBeNull();
  expect(getBodyScanDraft("two")).toBeNull();

  clearBodyScanDraft("one");
  expect(getBodyScanDraft("one")).toBeNull();
  expect(getBodyProfile()?.notes).toBe("Guest notes");
  expect(getBodyScanDraft()?.notes).toBe("Guest draft");
});
