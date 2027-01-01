import { afterEach, expect, it } from "vitest";
import { clearDeletedAccountDeviceState } from "./account-device-state";
import { loadBirthDataFor, saveBirthDataFor } from "./birth-data-storage";

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

it("clears one deleted account without touching other accounts, guests or device settings", () => {
  const retained = ["dw_cosmic_numerology:owner:other", "dw_cosmic_numerology:guest", "theme", "external:removed"];
  for (const key of retained) localStorage.setItem(key, "keep");
  localStorage.setItem("dw_cosmic_numerology:owner:removed", "erase");
  localStorage.setItem("dwai.home.rail.pin.v1:removed", "erase");
  sessionStorage.setItem("dw_daily_affirmation_removed_2026-12-29", "erase");
  saveBirthDataFor({ birthDate: "2000-01-01" }, "other");
  clearDeletedAccountDeviceState("removed");
  for (const key of retained) expect(localStorage.getItem(key)).toBe("keep");
  expect(loadBirthDataFor("other")?.birthDate).toBe("2000-01-01");
  expect(localStorage.getItem("dw_cosmic_numerology:owner:removed")).toBeNull();
  expect(localStorage.getItem("dwai.home.rail.pin.v1:removed")).toBeNull();
  expect(sessionStorage.getItem("dw_daily_affirmation_removed_2026-12-29")).toBeNull();
  saveBirthDataFor({ birthDate: "2000-01-01" }, "removed");
  clearDeletedAccountDeviceState("removed");
  expect(loadBirthDataFor("removed")).toBeNull();
  expect(loadBirthDataFor("other")?.birthDate).toBe("2000-01-01");
});
