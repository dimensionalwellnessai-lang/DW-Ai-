import { beforeEach, describe, expect, it } from "vitest";
import {
  hasLegacyNumerologyProfile,
  loadNumerologyProfile,
  recoverNumerologyProfile,
  saveNumerologyProfile,
} from "../lib/cosmic-profile-storage";
import { missingChartAngleNote, omitUnknownChartAngles } from "@shared/cosmic-chart-limits";

const legacyKey = "dw_cosmic_numerology";
const legacy = { fullName: "Marlowe Sample", birthDate: "1991-03-27" };

beforeEach(() => localStorage.clear());

describe("numerology storage", () => {
  it("keeps guest and account records independent", () => {
    const guest = { fullName: "", birthDate: "2001-01-18" };
    saveNumerologyProfile("owner-one", legacy);
    saveNumerologyProfile(null, guest);

    expect(loadNumerologyProfile("owner-one")).toEqual(legacy);
    expect(loadNumerologyProfile("owner-two")).toBeNull();
    expect(loadNumerologyProfile("guest")).toBeNull();
    expect(loadNumerologyProfile(null)).toEqual(guest);
  });

  it("only restores matching user-entered fields and keeps the original device record", () => {
    const raw = JSON.stringify(legacy);
    localStorage.setItem(legacyKey, raw);
    expect(hasLegacyNumerologyProfile()).toBe(true);
    expect(loadNumerologyProfile(null)).toBeNull();
    expect(loadNumerologyProfile("owner-one")).toBeNull();

    expect(recoverNumerologyProfile("owner-two", { ...legacy, fullName: "" })).toBe(false);
    expect(loadNumerologyProfile("owner-two")).toBeNull();

    const entered = { ...legacy, fullName: "MARLOWE SAMPLE" };
    expect(recoverNumerologyProfile("owner-one", entered)).toBe(true);
    expect(loadNumerologyProfile("owner-one")).toEqual(entered);
    expect(recoverNumerologyProfile("owner-one", legacy)).toBe(false);
    expect(loadNumerologyProfile("owner-one")).toEqual(entered);
    expect(localStorage.getItem(legacyKey)).toBe(raw);
  });

  it("restores an earlier date-only profile when no name was saved", () => {
    localStorage.setItem(legacyKey, JSON.stringify({ birthDate: legacy.birthDate }));
    expect(recoverNumerologyProfile(null, { fullName: "", birthDate: legacy.birthDate })).toBe(true);
    expect(loadNumerologyProfile(null)).toEqual({ fullName: "", birthDate: legacy.birthDate });
  });
});

describe("incomplete birth details", () => {
  const placements = [{ planet: "Sun" }, { planet: "Moon" }, { planet: "Ascendant" }, { planet: "Midheaven" }, { planet: "MC" }, { planet: "IC" }];

  it.each([
    ["", "Oakland"],
    ["08:52", " "],
    ["25:99", "Oakland"],
    [null, null],
  ])("keeps only date-based placements with time %s and city %s", (time, city) => {
    expect(omitUnknownChartAngles(placements, time, city)).toEqual(placements.slice(0, 2));
    expect(missingChartAngleNote(time, city)).toMatch(/angles are hidden/);
  });

  it("retains approximate angles when time and place are both supplied", () => {
    expect(omitUnknownChartAngles(placements, "08:52:00", "Oakland")).toEqual(placements);
    expect(missingChartAngleNote("08:52:00", "Oakland")).toBeNull();
  });
});
