import { describe, expect, it } from "vitest";
import { defaults, ideas, matchFlags, suggestions, unitCost, list, missing } from "./kitchen";
describe("Food decisions", () => {
  it("combines empty or populated shelves and does not assume quantities", () => {
    const rows = ideas([...list("Banana, banana"), ...list("oats, water")], defaults);
    expect(rows[0].need).toEqual([]);
    expect(rows[0].recipe.name).toBe("Banana oat bowl");
    expect(missing(["milk"], ["oat milk"])).toEqual(["milk"]);
    expect(ideas([], defaults).every((row) => row.need.length)).toBe(true);
  });
  it("separates the role of egg in baking, scrambling and foaming", () => {
    expect(suggestions("egg", defaults, "Scramble").join()).toContain("kala namak");
    expect(suggestions("eggs", defaults, "Binding").join()).toContain("banana");
    expect(suggestions("eggs", defaults, "Foam").join()).toContain("aquafaba");
  });
  it("checks vegan swaps against actual bases and derivative names", () => {
    const p = { ...defaults, vegan: true, allergies: "soy, cashews, dairy, sesame" };
    expect(suggestions("egg", p, "Scramble").join()).not.toContain("tofu");
    expect(suggestions("milk", p, "Binding").join()).toContain("oat milk");
    expect(suggestions("milk", p, "Binding").join()).not.toContain("soy milk");
    for (const value of ["tofu", "casein", "whey", "tahini", "cashew cream", "contains eggs"])
      expect(matchFlags(value, p).length).toBeGreaterThan(0);
    expect(matchFlags("eggplant", p)).toEqual([]);
    expect(ideas([], p).some((i) => i.recipe.name.includes("scramble"))).toBe(false);
  });
  it("offers plant-based swaps according to ingredient role and exclusions", () => {
    const vegan = { ...defaults, vegan: true };
    expect(suggestions("eggs", vegan, "Scramble").join()).toContain("tofu");
    expect(suggestions("egg", { ...vegan, allergies: "chickpeas" }, "Foam")).toEqual([]);
    expect(suggestions("eggs", { ...vegan, allergies: "soy, chickpea" }, "Scramble")).toEqual([]);
  });
  it("checks compound preferences, plural bases and alternate names before offering swaps",()=>{
    const restricted={...defaults,allergies:"oats, soy milk, flaxseed, sesame"};
    expect(suggestions("milk",restricted,"Binding")).toEqual(["Equal volume of rice milk"]);
    expect(suggestions("eggs",restricted,"Binding").join()).not.toContain("flax");
    expect(matchFlags("may contain tofu and tahini",restricted)).toHaveLength(2);
    expect(matchFlags("soy lecithin",restricted)).toContain("Allergy · soy milk");
  });
  it("never treats missing prices or zero quantities as bargains", () => {
    expect(unitCost("", "28")).toBeNull();
    expect(unitCost("2", "0")).toBeNull();
    expect(unitCost("-1", "4")).toBeNull();
    expect(unitCost("2", "100")).toBe(0.02);
  });
});
