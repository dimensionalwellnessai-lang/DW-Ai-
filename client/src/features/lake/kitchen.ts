export type Profile = { allergies: string; avoid: string; vegan: boolean };
export type Grocery = { name: string; price: string; inCart: boolean };
export type Recipe = { name: string; items: string[]; steps: string[] };
export const places = ["Fridge", "Pantry", "Freezer"] as const;
export type Place = (typeof places)[number];
export type Kitchen = {
  stock: Record<Place, string[]>;
  profiles: Record<string, Profile>;
  person: string;
  groceries: Grocery[];
  budget: string;
  recipe?: Recipe;
  cookingId?: string;
  step: number;
  timer?: number;
  saved: Recipe[];
};
export const defaults: Profile = { allergies: "", avoid: "", vegan: false };
export const emptyKitchen: Kitchen = {
  stock: { Fridge: [], Pantry: [], Freezer: [] },
  profiles: { Me: defaults },
  person: "Me",
  budget: "",
  groceries: [],
  step: 0,
  saved: [],
};
export const list = (text: string) =>
  Array.from(
    new Set(
      text
        .toLowerCase()
        .split(/[,;\n]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
const aliases: Record<string, string[]> = {
  oat: ["oat","oatmeal"],
  flax: ["flax","flaxseed","linseed"],
  chickpea: ["aquafaba", "chickpea", "garbanzo"],
  dairy: [
    "dairy",
    "milk",
    "butter",
    "whey",
    "casein",
    "caseinate",
    "ghee",
    "cheese",
    "cream",
    "yogurt",
    "lactose",
  ],
  soy: ["soy", "soya", "soybean", "soybeans", "tofu", "tempeh", "miso", "edamame"],
  nut: [
    "tree nut",
    "nut",
    "almond",
    "walnut",
    "cashew",
    "pecan",
    "pistachio",
    "macadamia",
    "hazelnut",
    "brazil nut",
    "peanut",
  ],
  egg: ["egg", "albumen", "ovalbumin", "mayonnaise"],
  sesame: ["sesame", "tahini", "benne"],
  wheat: ["wheat", "semolina", "spelt", "farro", "bulgur", "durum", "seitan", "couscous"],
  gluten: ["wheat", "barley", "rye", "malt", "gluten", "spelt", "seitan", "farro"],
  fish: ["fish", "cod", "tuna", "salmon", "anchovy"],
  shellfish: ["shellfish", "shrimp", "prawn", "crab", "lobster", "mussel"],
};
const neutral = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
export function contains(text: string, token: string) {
  const w = neutral(token);
  if (!w) return false;
  return [w, w + "s", w + "es"].some((word) =>
    (" " + neutral(text) + " ").includes(" " + word + " ")
  );
}
export function matchFlags(input: string, profile: Profile) {
  const normalized = input.replace(
    /\b(oat|almond|rice|coconut|soy|hemp|cashew|pea) (milk|butter|cream)\b/gi,
    "$1 beverage"
  );
  const test = (term: string) => {
    const groups = Object.entries(aliases).filter(
      ([key, values]) => contains(term, key) || values.some((v) => contains(term, v))
    );
    return (
      (contains(input, term) && !groups.length) ||
      groups.some(([name,values])=>values.some(v=>contains(name==="dairy"?normalized:input,v)))
    );
  };
  const allergies = list(profile.allergies).filter(test);
  const avoid = list(profile.avoid).filter(test);
  const animal =
    profile.vegan &&
    [
      "egg",
      "dairy",
      "fish",
      "shellfish",
      "chicken",
      "beef",
      "pork",
      "honey",
      "gelatin",
      "lard",
      "meat",
      "bacon",
      "turkey",
      "lamb",
      "tallow",
    ].some(test);
  return [
    ...allergies.map((a) => "Allergy · " + a),
    ...avoid.map((a) => "Avoid · " + a),
    ...(animal ? ["Check vegan ingredients"] : []),
  ];
}
export function suggestions(item: string, profile: Profile, role: string) {
  const choices = contains(item, "egg")
    ? role === "Scramble"
      ? [
          "120 g firm tofu with a pinch of kala namak for a savory sulfur note",
          "¼ cup chickpea flour whisked with ¼ cup water, cook through",
        ]
      : role === "Binding"
        ? [
            "1 tbsp ground flax + 3 tbsp water, gel for 10 min",
            "¼ cup mashed banana for moist sweet bakes",
          ]
        : ["3 tbsp aquafaba, whipped for foam"]
    : contains(item, "milk")
      ? [
          "Equal volume of unsweetened oat milk",
          "Equal volume of unsweetened soy milk",
          "Equal volume of rice milk",
        ]
      : contains(item, "butter")
        ? ["Olive oil for sautéing", "Sunflower oil for sautéing"]
        : contains(item, "tofu") || contains(item, "chicken")
          ? ["Cooked chickpeas for a bowl", "Cooked lentils for a filling"]
          : contains(item, "peanut") || contains(item, "almond")
            ? ["Sunflower seed butter", "Tahini"]
            : contains(item, "yogurt")
              ? ["Unsweetened coconut yogurt", "Plain soy yogurt"]
              : [];
  return choices.filter((x) => !matchFlags(x, profile).length);
}

export const recipes: Recipe[] = [
  {
    name: "Banana oat bowl",
    items: ["oats", "banana", "water"],
    steps: [
      "Bring 1 cup of water to a simmer for each half cup of rolled oats.",
      "Stir in oats and cook according to the package, stirring occasionally.",
      "Remove from heat and top with sliced banana.",
    ],
  },
  {
    name: "Warm chickpea rice bowl",
    items: ["rice", "chickpeas", "lemon"],
    steps: [
      "Prepare rice according to the package.",
      "Drain canned chickpeas and warm them with a splash of water until hot.",
      "Spoon over the rice and squeeze fresh lemon on top.",
    ],
  },
  {
    name: "Tomato lentil soup",
    items: ["lentils", "tomatoes", "water"],
    steps: [
      "Rinse red lentils and simmer in water according to package directions.",
      "Once tender, stir in chopped tomatoes and simmer until cooked through.",
      "Mash a few spoonfuls for a thicker soup and serve warm.",
    ],
  },
  {
    name: "Garden scramble",
    items: ["eggs", "spinach", "olive oil"],
    steps: [
      "Warm a little oil in a pan and wilt washed spinach.",
      "Add beaten eggs. Stir gently until fully set, 160°F / 71°C for an egg dish.",
    ],
  },
  {
    name: "Tofu scramble",
    items: ["tofu", "spinach", "olive oil"],
    steps: [
      "Drain and crumble firm tofu. Warm olive oil in a skillet.",
      "Cook tofu until hot, stirring often. Add washed spinach and cook until wilted.",
      "Season to taste. A small pinch of kala namak adds an egg-like flavor.",
    ],
  },
  {
    name: "Berry smoothie",
    items: ["berries", "banana", "oat milk"],
    steps: [
      "Wash the fresh berries and peel a banana.",
      "Blend with pasteurized oat milk until smooth.",
    ],
  },
];
export function missing(items: string[], stock: string[]) {
  return items.filter((i) => !stock.some((s) => neutral(i) === neutral(s)));
}
export function ideas(stock: string[], profile: Profile) {
  return recipes
    .filter((r) => !r.items.some((i) => matchFlags(i, profile).length))
    .map((r) => ({ recipe: r, need: missing(r.items, stock) }))
    .sort((a, b) => a.need.length - b.need.length);
}
export function unitCost(price: string, quantity: string) {
  return price.trim() !== "" && +price >= 0 && +quantity > 0 && Number.isFinite(+price / +quantity)
    ? +price / +quantity
    : null;
}
