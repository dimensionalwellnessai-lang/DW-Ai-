import { describe, it, expect, afterEach } from "vitest";
import { resourceStorage, cookingHistory, mealStorage } from "../../lib/guest-storage";

afterEach(() => localStorage.clear());

describe("device records across profile switches", () => {
  it("keeps resource attachments, grocery lists and exclusions with their creator", () => {
    for (const id of [undefined, "profile-a", "profile-b"]) {
      const records = resourceStorage(id),
        meals = mealStorage(id);
      expect(records.getUserResources()).toHaveLength(0);
      expect(meals.getGroceryLists()).toHaveLength(0);
      expect(records.getDomainExclusions("workouts")).toEqual([]);
      expect(records.getDomainExclusions("meals")).toEqual([]);
      const name = id ?? "visitor";
      records.addDomainExclusion("workouts", name);
      records.addDomainExclusion("meals", name);
      records.saveUserResource({
        title: name,
        variant: "link",
        resourceType: "workout",
        description: "test",
        tags: [],
      });
      meals.createGroceryList(name);
    }
    for (const id of ["profile-a", "profile-b", undefined]) {
      const name = id ?? "visitor",
        records = resourceStorage(id);
      expect(records.getDomainExclusions("workouts")).toEqual([name]);
      expect(records.getDomainExclusions("meals")).toContain(name);
      expect(records.getUserResources().map((r) => r.title)).toEqual([name]);
      expect(mealStorage(id).getActiveGroceryList()?.name).toBe(name);
    }
  });
  it("does not resume or delete a cook session from another profile", () => {
    const guest = cookingHistory(),
      first = cookingHistory("profile-a"),
      second = cookingHistory("profile-b");
    first.upsertCookSessionHistoryEntry({
      id: "a",
      recipe: {
        id: "recipe",
        title: "Soup",
        description: "",
        servings: 1,
        prepTimeMinutes: 5,
        cookTimeMinutes: 10,
        tags: [],
        dietaryTags: [],
        ingredients: [],
        steps: [],
        source: "user-saved",
        createdAt: 1,
      },
      startedAt: 1,
      completedAt: null,
      currentStep: 0,
      status: "in-progress",
      checkedIngredients: [],
      completedSteps: [],
      notes: "Private note",
      mismatchReports: [],
    });
    second.deleteCookSessionHistoryEntry("a");
    expect(guest.getActiveCookSession()).toBeNull();
    expect(second.getCookSessionHistory()).toEqual([]);
    expect(cookingHistory("profile-a").getActiveCookSession()?.notes).toBe("Private note");
  });
});
