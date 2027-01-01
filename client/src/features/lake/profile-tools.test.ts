import { describe, it, expect, afterEach } from "vitest";
import {
  getFinanceProfile,
  getSpiritualProfile,
  saveFinanceProfile,
  saveSpiritualProfile,
  getSavedRoutines,
  updateSavedRoutineSteps,
  resourceStorage,
  cookingHistory,
  mealStorage,
} from "../../lib/guest-storage";

afterEach(() => localStorage.clear());

describe("device records across profile switches", () => {
  it("keeps money and reflection preferences separate between guest and account profiles", () => {
    for (const id of [undefined, "first", "second"]) {
      const notes = id ?? "visitor";
      expect(getFinanceProfile(id)).toBeNull();
      expect(getSpiritualProfile(id)).toBeNull();
      saveFinanceProfile(
        {
          notes,
          budgetTier: null,
          moneyEmotion: null,
          savingsGoal: null,
          monthlyBudget: 100,
          spendingBoundaries: [],
          financialPriorities: [],
          stressors: [],
          updatedAt: 0,
        },
        id
      );
      saveSpiritualProfile(
        {
          notes,
          practices: [],
          reflectionCadence: null,
          groundingNeeds: [],
          beliefSystem: null,
          values: [],
          dailyIntention: "",
          gratitudeAreas: [],
          updatedAt: 0,
        },
        id
      );
    }
    for (const id of ["second", undefined, "first"]) {
      expect(getFinanceProfile(id)?.notes).toBe(id ?? "visitor");
      expect(getSpiritualProfile(id)?.notes).toBe(id ?? "visitor");
    }
  });
  it("recovers known routines with missing instructions while preserving user edits", () => {
    localStorage.setItem(
      "dw:routines:owner:first",
      JSON.stringify([
        { id: "a", title: "Active Recovery Stretch", tags: ["recovery"], data: { steps: [] } },
        { id: "b", title: "Private routine", tags: ["recovery"], data: { steps: ["My steps"] } },
      ])
    );
    expect(getSavedRoutines("second")).toEqual([]);
    expect(getSavedRoutines("first")[0].data).toMatchObject({
      steps: expect.arrayContaining([expect.stringContaining("shoulders")]),
    });
    updateSavedRoutineSteps("a", ["Edited"], "first");
    expect(getSavedRoutines("first").map((item) => item.data)).toEqual([
      { steps: ["Edited"] },
      { steps: ["My steps"] },
    ]);
  });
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
