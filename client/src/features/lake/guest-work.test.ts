import { afterEach, expect, it } from "vitest";
import { copySelectedGuestWork, guestChoices, lakeKey } from "./guest-work";
import { emptyKitchen } from "./kitchen";

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

it("keeps guest work separate until a specific selection, without copying an old timer or request", () => {
  const kitchen = JSON.stringify({
    ...emptyKitchen,
    timer: 1000,
    cookingId: "old",
    photos: ["private"],
  });
  sessionStorage.setItem(lakeKey("kitchen"), kitchen);
  sessionStorage.setItem(
    lakeKey("practice"),
    JSON.stringify({ sequence: ["press"], logs: [], requestId: "old" })
  );
  expect(guestChoices()).toHaveLength(2);
  expect(copySelectedGuestWork("new", [])).toEqual([]);
  expect(localStorage.length).toBe(0);
  expect(copySelectedGuestWork("new", ["kitchen"])).toEqual(["kitchen"]);
  expect(sessionStorage.getItem(lakeKey("kitchen"))).toBe(kitchen);
  const copy = JSON.parse(localStorage.getItem(lakeKey("kitchen", "new"))!);
  expect(copy.profiles).toEqual(emptyKitchen.profiles);
  expect(copy.timer).toBeUndefined();
  expect(copy.photos).toBeUndefined();
  expect(copy.cookingId).not.toEqual("old");
  expect(localStorage.getItem(lakeKey("practice", "new"))).toBeNull();
  expect(localStorage.getItem(lakeKey("kitchen", "other"))).toBeNull();
  expect(copySelectedGuestWork("new", ["practice"])).toEqual(["practice"]);
  expect(JSON.parse(localStorage.getItem(lakeKey("practice", "new"))!).requestId).not.toBe("old");
});

it("refuses remote, malformed or conflicting records", () => {
  sessionStorage.setItem(lakeKey("kitchen"), "{");
  sessionStorage.setItem(
    lakeKey("practice"),
    JSON.stringify({ sequence: ["mini"], logs: [], remote: "belongs elsewhere" })
  );
  expect(guestChoices()).toEqual([]);
  expect(copySelectedGuestWork("new", ["practice", "kitchen"])).toEqual([]);
  sessionStorage.setItem(lakeKey("kitchen"), JSON.stringify(emptyKitchen));
  localStorage.setItem(lakeKey("kitchen", "new"), "already exists");
  expect(copySelectedGuestWork("new", ["kitchen"])).toEqual([]);
  expect(localStorage.getItem(lakeKey("kitchen", "new"))).toBe("already exists");
});
