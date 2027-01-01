import { isBundledIOS } from "@/lib/bundled-ios";
import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/queryClient";
import { JourneyLink, useJourneyNavigation } from "@/lib/journey-navigation";
import { calendarLocalDate } from "@/lib/calendar-view";
import {
  Apple,
  Camera,
  ShoppingBasket,
  HeartPulse,
  Leaf,
  ChefHat,
  Notebook,
  SlidersHorizontal,
} from "lucide-react";
import { homeChatIntentHref } from "../home/home-chat-intent";
import { usePersonalHomeSources } from "../home/use-personal-home-sources";
import { Scene, ReadAloud, Tool } from "./Scene";
import { VideoSearch } from "./ChatTools";
import { Scan } from "./Scan";
import { useDevice, useMeals, daysAgo, lastWeek } from "./data";
import {
  places,
  list,
  defaults,
  emptyKitchen,
  matchFlags,
  contains,
  suggestions,
  unitCost,
  ideas,
  missing,
  type Recipe,
  type Place,
  type Profile,
  type Kitchen,
} from "./kitchen";
const names: Record<string, string> = {
  food: "Food & Meals",
  kitchen: "Scan my kitchen",
  diet: "Food preferences",
  groceries: "Groceries",
  compare: "Compare products",
  nutrition: "Nutrition",
  recipe: "Cook with DW",
  ingredient: "Explore an ingredient",
};
export const foodRoutes = Object.keys(names);
const path = (area: string) => "/wellness/" + area;
const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
function lineItems(items: unknown) {
  return Array.isArray(items)
    ? (items
        .map((i) => (typeof i === "string" ? i : typeof i?.name === "string" ? i.name : ""))
        .filter(Boolean) as string[])
    : [];
}
function IngredientNote({ name }: { name: string }) {
  const notes = [
    [
      "lecithin",
      "An emulsifier that helps oil and water stay mixed. Check the source, which can include soy, sunflower or egg.",
    ],
    [
      "kala namak",
      "Black salt adds a sulfur-like flavor to a scramble. It contributes sodium and doesn’t replace the binding action of eggs.",
    ],
    [
      "oat milk",
      "Oats and water form the base. Check for added sugar, fortification and gluten cross-contact if that matters for you.",
    ],
    [
      "banana",
      "Mashed banana adds moisture and sweetness. It can help bind a dense bake but won’t create whipped foam.",
    ],
    [
      "tofu",
      "Tofu is made from soybeans. Firm tofu crumbles well in a scramble. It’s a poor choice for someone avoiding soy.",
    ],
    ["whey", "Whey is a milk protein. Lactose-free products can still contain milk proteins."],
    [
      "tahini",
      "Tahini is a paste made from sesame seeds. Some dairy-free spreads and dressings use it as a base.",
    ],
    [
      "aquafaba",
      "The liquid from cooked chickpeas can be whipped into foam. Check legume restrictions before using it.",
    ],
  ].find(([key]) => contains(name, key));
  return notes ? (
    <div className="dw-panel">
      <span className="dw-kicker">In the kitchen</span>
      {notes[1]}
    </div>
  ) : null;
}
function Flags({ value, profile }: { value: string; profile: Profile }) {
  const flags = matchFlags(value, profile);
  return flags.length ? <small role="alert">{flags.join(" · ")}</small> : null;
}
function Timer({ until, start }: { until?: number; start: (end?: number) => void }) {
  const [minutes, input] = useState("5"),
    [now, set] = useState(Date.now);
  useEffect(() => {
    if (!until) return;
    const id = setInterval(() => set(Date.now()), 500);
    return () => clearInterval(id);
  }, [until]);
  const left = until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;
  return (
    <div className="dw-timer">
      {until ? (
        <>
          <span role="timer">
            {left ? Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0") : "Time’s up"}
          </span>
          <button onClick={() => start()}>Clear timer</button>
        </>
      ) : (
        <>
          <label>
            Minutes
            <input
              type="number"
              value={minutes}
              min="1"
              max="360"
              onChange={(e) => input(e.target.value)}
            />
          </label>
          <button
            disabled={!(Number.isInteger(+minutes) && +minutes > 0 && +minutes <= 360)}
            onClick={() => {
              set(Date.now());
              start(Date.now() + 60000 * +minutes);
            }}
          >
            Start timer
          </button>
        </>
      )}
    </div>
  );
}
const product = { name: "", ingredients: "", quantity: "", price: "" };
type Product = typeof product;

export default function Food({ area }: { area: string }) {
  const { user } = useAuth(),
    nav = useJourneyNavigation(),
    client = useQueryClient();
  const [k, save, failed] = useDevice<Kitchen>("kitchen", emptyKitchen);
  const [term, search] = useDevice("ingredient", "");
  const [products, changeProducts] = useDevice("products", [product, product]);
  const [place, select] = useDevice<Place>("kitchen-place", "Fridge"),
    [text, set] = useState(""),
    [note, say] = useState(""),
    [role, changeRole] = useState("Scramble");
  const [which, choose] = useState(0),
    [unit, measurement] = useDevice("comparison-unit", "g"),
    [duration, span] = useState(7);
  const [itemText, enter] = useState("");
  const [newName, name] = useState(""),
    [edit, swap] = useState(-1);
  const login = isBundledIOS() ? <small>Meal logging needs a connected account.</small> : (
    <JourneyLink className="dw-chip" href={"/login?returnTo=" + encodeURIComponent(path(area))}>
      Sign in to log
    </JourneyLink>
  );
  const profile = k.profiles[k.person],
    stock = places.flatMap((p) => k.stock[p]),
    recipe = k.recipe;
  const personal = usePersonalHomeSources(area === "food" ? user?.id : undefined);
  const meals = useMeals();
  const recent = meals.rows.filter(
    (m) => m.loggedAt && lastWeek(calendarLocalDate(new Date(m.loggedAt)))
  );
  const records = meals.rows.filter(
    (m) =>
      m.loggedAt &&
      +new Date(m.loggedAt) >= +daysAgo(duration - 1) &&
      +new Date(m.loggedAt) <= Date.now()
  );
  const matched = records.filter(
    (m) => term.trim() && lineItems(m.items).some((i) => contains(i, term))
  );
  const covered = records.filter((m) => lineItems(m.items).length);
  const plant = covered.filter((m) =>
    lineItems(m.items).some((i) => /bean|lentil|chickpea|tofu|tempeh/i.test(i))
  );
  const patch = (part: Partial<Kitchen>) => save({ ...k, ...part });
  const changeProfile = (p: Partial<Profile>) =>
    patch({ profiles: { ...k.profiles, [k.person]: { ...profile, ...p } } });
  const ask = (v: string) => nav.open(homeChatIntentHref(user?.id, v));
  const go = (a: string) => nav.open(path(a));
  const inspect = (i: string) => {
    search(i);
    go("ingredient");
  };
  function add(items: string[]) {
    const groceries = k.groceries.slice();
    items.forEach((name) => {
      if (!groceries.some((g) => g.name === name))
        groceries.push({ name, price: "", inCart: false });
    });
    patch({ groceries });
    say(groceries.length - k.groceries.length + " added to Groceries.");
  }
  function pick(r: Recipe) {
    patch({ recipe: r, step: 0, timer: undefined, cookingId: crypto.randomUUID() });
    go("recipe");
  }
  type MealRequest = {
    title: string;
    items: string[];
    requestId: string;
    recipe: boolean;
    done?: boolean;
  };
  const [receipt, persistReceipt, receiptError] = useDevice<MealRequest | null>(
    "meal." + (area === "recipe" ? "recipe" : "manual"),
    null
  );
  const [fallbackId] = useState(() => crypto.randomUUID());
  const inRecipe = area === "recipe";
  const cookingId = k.cookingId ?? fallbackId;
  const pendingMeal = receipt && !receipt.done ? receipt : null;
  const logged = receipt?.done && receipt.requestId === cookingId;
  const log = useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: async (entry: MealRequest) => {
      if (!user || !entry.title.trim() || !entry.items.length || !persistReceipt(entry))
        throw Error();
      await apiRequest("POST", "/api/meal-logs", {
        expectedOwner: user.id,
        requestId: entry.requestId,
        title: entry.title,
        items: entry.items.map((name) => ({ name })),
      });
      return entry;
    },
    onSuccess: (entry) => {
      persistReceipt(entry.recipe ? { ...entry, done: true } : null);
      client.invalidateQueries({ queryKey: ["/api/meal-logs"] });
      set("");
      enter("");
      say("Meal logged. You can review it in Nutrition.");
    },
  });
  const invalidPrice = k.groceries.some((g) => g.inCart && Number(g.price) < 0);
  const total = k.groceries.reduce(
    (v, g) => v + (g.inCart && Number(g.price) > 0 ? +g.price : 0),
    0
  );
  const missingPrices = k.groceries.filter((g) => g.inCart && !g.price).length;
  const costs = products.map((p) => unitCost(p.price, p.quantity));
  const warnings = products.map((p) => matchFlags(p.ingredients, profile));
  const active = products[which];
  function productChange(v: Partial<Product>) {
    changeProducts(products.map((p, j) => (j === which ? { ...p, ...v } : p)));
  }
  const find = area === "recipe" ? (recipe?.items[edit] ?? "") : term;
  const swaps = suggestions(
    find,
    profile,
    area === "recipe" && recipe?.name === "Garden scramble" ? "Scramble" : role
  );
  const showOptions = (
    <div className="dw-stack">
      {contains(find, "egg") && area !== "recipe" && (
        <label>
          What does the egg do?
          <select value={role} onChange={(e) => changeRole(e.target.value)}>
            {["Scramble", "Binding", "Foam"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      )}
      {swaps.map((v) => (
        <button
          key={v}
          className="dw-chip text-left"
          onClick={() => {
            if (area !== "recipe") {
              add([v]);
              return;
            }
            if (!recipe) return;
            const tofu = recipe.name === "Garden scramble" && contains(v, "tofu");
            const chickpea = recipe.name === "Garden scramble" && contains(v, "chickpea");
            const steps = tofu
              ? [
                  "Drain the tofu and crumble it. Warm the oil and cook the tofu until hot.",
                  "Add the washed spinach and cook until wilted. Finish with a pinch of kala namak if desired.",
                ]
              : chickpea
                ? [
                    "Whisk the chickpea flour and water to a smooth batter. Wash the spinach and wilt it in a lightly oiled pan.",
                    "Add the batter and stir over medium heat until fully cooked through. Follow the flour package’s cooking directions. Do not taste raw batter.",
                  ]
                : [];
            patch({
              cookingId: crypto.randomUUID(),
              recipe: {
                name: tofu ? "Tofu scramble" : chickpea ? "Chickpea scramble" : recipe.name,
                items: recipe.items.map((s, i) => (i === edit ? v : s)),
                steps,
              },
              step: 0,
              timer: undefined,
            });
            swap(-1);
          }}
        >
          {v} · {area !== "recipe" ? "Add to list" : "Use instead"}
        </button>
      ))}
      {!swaps.length && (
        <small>No matching built-in swaps. Check unfamiliar products carefully.</small>
      )}
      <button
        className="dw-chip"
        onClick={() =>
          ask(
            "Help me research alternatives to " +
              find +
              " for " +
              (recipe && area === "recipe" ? recipe.name : role) +
              ". " +
              (profile.vegan ? "Use plant-based options. " : "") +
              "Ask about allergies and check ingredient bases, amounts, cooking changes and source reliability before recommending anything."
          )
        }
      >
        Research alternatives with DW
      </button>
    </div>
  );
  const matchedRecipe = recipe?.items.some((i) => matchFlags(i, profile).length);
  const profileLink = (
    <Tool
      href={path("diet")}
      icon={<SlidersHorizontal />}
      title="Ingredients, Allergies & Dietary Preferences"
      note={
        k.person +
        (profile.vegan ? " · Vegan" : "") +
        " · " +
        list(profile.allergies).length +
        " allergy entries"
      }
    />
  );
  const precaution = (
    <small>
      Suggestions use a built-in list. Research opens a question in chat. Checks use ingredient
      names and common aliases. They can miss derivatives and cross-contact. Verify every label and
      manufacturer warning, including substitute ingredients.
    </small>
  );
  const content = () => {
    switch (area) {
      case "diet":
        return (
          <>
            <h2>Who’s eating?</h2>
            <div className="dw-actions">
              {Object.keys(k.profiles).map((p) => (
                <button aria-pressed={p === k.person} key={p} onClick={() => patch({ person: p })}>
                  {p}
                </button>
              ))}
            </div>
            <details>
              <summary className="py-3">Add a household profile</summary>
              <input
                aria-label="Profile name"
                value={newName}
                onChange={(e) => name(e.target.value)}
              />
              <button
                className="dw-chip mt-2"
                disabled={!newName.trim() || newName.trim() in k.profiles}
                onClick={() => {
                  patch({
                    profiles: { ...k.profiles, [newName.trim()]: defaults },
                    person: newName.trim(),
                  });
                  name("");
                }}
              >
                Add person
              </button>
            </details>
            <label>
              Allergies for {k.person}
              <textarea
                placeholder="Soy, sesame, cashews…"
                value={profile.allergies}
                onChange={(e) => changeProfile({ allergies: e.target.value })}
              />
            </label>
            <label>
              Ingredients to avoid
              <textarea
                placeholder="Dislikes or other restrictions"
                value={profile.avoid}
                onChange={(e) => changeProfile({ avoid: e.target.value })}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={profile.vegan}
                onChange={(e) => changeProfile({ vegan: e.target.checked })}
              />{" "}
              Make my suggestions vegan
            </label>
            <small>
              Separate entries with commas. Only the selected person’s profile is applied in this
              kitchen. These preferences stay on this device.
            </small>
            {precaution}
            <button className="dw-primary" onClick={() => go("kitchen")}>
              Find meals for {k.person}
            </button>
          </>
        );
      case "kitchen":
        return (
          <>
            <p>Use any combination. Review each reading before adding it.</p>
            <div className="dw-actions">
              {places.map((p) => (
                <button
                  key={p}
                  aria-pressed={place === p}
                  onClick={() => {
                    select(p);
                    set("");
                  }}
                >
                  {p} · {k.stock[p].length}
                </button>
              ))}
            </div>
            <Scan
              key={place}
              purpose="kitchen"
              onRead={(v) => set([text, v].filter(Boolean).join(", "))}
            />
            <label>
              {place} items
              <textarea
                value={text}
                onChange={(e) => set(e.target.value)}
                placeholder="Type or dictate, separated by commas"
              />
            </label>
            <button
              className="dw-primary"
              disabled={!list(text).length}
              onClick={() => {
                patch({
                  stock: { ...k.stock, [place]: [...new Set([...k.stock[place], ...list(text)])] },
                });
                set("");
              }}
            >
              Add to {place.toLowerCase()}
            </button>
            {places.map(
              (p) =>
                k.stock[p].length > 0 && (
                  <div key={p}>
                    <b>{p}</b>
                    <div className="dw-actions">
                      {k.stock[p].map((i) => (
                        <button
                          key={i}
                          aria-label={"Remove " + i + " from " + p}
                          onClick={() =>
                            patch({ stock: { ...k.stock, [p]: k.stock[p].filter((s) => s !== i) } })
                          }
                        >
                          {i} ×
                        </button>
                      ))}
                    </div>
                  </div>
                )
            )}
            <h2>What can I make?</h2>
            {profileLink}
            {precaution}
            {ideas(stock, profile).map(({ recipe: r, need }) => (
              <Tool
                key={r.name}
                title={r.name}
                note={
                  need.length
                    ? "Check or buy · " + need.join(", ")
                    : "All ingredients listed · Check quantities"
                }
                action={() => pick(r)}
              />
            ))}
            <button
              className="dw-chip"
              onClick={() =>
                ask(
                  "Suggest meals using " +
                    (stock.join(", ") || "what I have available") +
                    ". " +
                    (profile.vegan ? "Keep it vegan. " : "") +
                    "Ask about allergies and quantities before planning."
                )
              }
            >
              More ideas from my kitchen
            </button>
          </>
        );
      case "recipe":
        return recipe ? (
          <>
            <span className="dw-kicker">For {k.person}</span>
            <h2>{recipe.name}</h2>
            <small>Tap any ingredient to explore or substitute it.</small>
            {recipe.items.map((i, index) => (
              <div key={index}>
                <button className="dw-tool" onClick={() => swap(edit === index ? -1 : index)}>
                  {i} ›
                </button>
                <Flags value={i} profile={profile} />
                {edit === index && (
                  <div className="dw-panel">
                    <button onClick={() => inspect(i)}>What is this ingredient?</button>
                    {showOptions}
                  </div>
                )}
              </div>
            ))}
            {profileLink}
            {precaution}
            {matchedRecipe ? (
              <p role="alert">
                This meal conflicts with the selected profile. Review the flagged ingredients before
                proceeding.
              </p>
            ) : (
              <>
                <div className="dw-actions">
                  <button onClick={() => add(missing(recipe.items, stock))}>
                    Add missing groceries
                  </button>
                  <JourneyLink href={path("groceries")}>Groceries</JourneyLink>
                  <button
                    onClick={() => {
                      patch({ saved: [recipe, ...k.saved.filter((r) => r.name !== recipe.name)] });
                      say(
                        user
                          ? "Recipe saved on this device."
                          : "Saved in this tab for your guest session."
                      );
                    }}
                  >
                    Save recipe
                  </button>
                </div>
                {recipe.steps.length ? (
                  <div className="dw-panel">
                    <span className="dw-kicker">
                      Step {k.step + 1} of {recipe.steps.length}
                    </span>
                    <p>{recipe.steps[k.step]}</p>
                    <ReadAloud key={k.step} text={recipe.steps[k.step]} label="Read step" />
                    <div className="dw-actions">
                      <button disabled={!k.step} onClick={() => patch({ step: k.step - 1 })}>
                        Previous
                      </button>
                      {k.step + 1 < recipe.steps.length ? (
                        <button className="dw-primary" onClick={() => patch({ step: k.step + 1 })}>
                          Next step
                        </button>
                      ) : !user ? (
                        login
                      ) : (
                        <button
                          disabled={log.isPending || !!pendingMeal || !!logged}
                          onClick={() =>
                            log.mutate({
                              title: recipe.name,
                              items: recipe.items,
                              requestId: cookingId,
                              recipe: true,
                            })
                          }
                        >
                          {logged ? "Meal logged" : "I ate this · Log meal"}
                        </button>
                      )}
                    </div>
                    <Timer until={k.timer} start={(timer) => patch({ timer })} />
                    <small>Keep this view open to see the timer. No background alarm.</small>
                  </div>
                ) : (
                  <button
                    className="dw-chip"
                    onClick={() =>
                      ask(
                        "Adapt the cooking steps for " +
                          recipe.name +
                          " with these substitutions: " +
                          recipe.items.join(", ") +
                          ". Ask about allergies first."
                      )
                    }
                  >
                    Adapt cooking steps with DW
                  </button>
                )}
              </>
            )}
          </>
        ) : (
          <Tool href={path("kitchen")} title="Choose a recipe" />
        );
      case "groceries":
        return (
          <>
            <div className="dw-panel">
              <span className="dw-kicker">
                In your cart · {k.groceries.filter((g) => g.inCart).length} items
              </span>
              <h2>{invalidPrice ? "Check negative prices" : money(total)}</h2>
              <small>Before tax · {missingPrices} missing prices</small>
              <label>
                Trip budget ($)
                <input
                  type="number"
                  min="0"
                  value={k.budget}
                  onChange={(e) => patch({ budget: e.target.value })}
                />
              </label>
              {k.budget && +k.budget >= 0 && !invalidPrice && (
                <p>
                  {money(Math.abs(+k.budget - total))}{" "}
                  {+k.budget < total ? "over budget" : "remaining"}
                </p>
              )}
              <JourneyLink className="dw-primary" href={path("compare")}>
                Compare two products
              </JourneyLink>
            </div>
            <label>
              Add items
              <input
                placeholder="Apples, rice…"
                value={text}
                onChange={(e) => set(e.target.value)}
              />
            </label>
            <button
              className="dw-chip"
              disabled={!list(text).length}
              onClick={() => {
                add(list(text));
                set("");
              }}
            >
              Add to list
            </button>
            {k.groceries.map((g, i) => (
              <div className="dw-panel" key={g.name}>
                <label>
                  <input
                    type="checkbox"
                    checked={g.inCart}
                    onChange={(e) =>
                      patch({
                        groceries: k.groceries.map((v, j) =>
                          j === i ? { ...g, inCart: e.target.checked } : v
                        ),
                      })
                    }
                  />{" "}
                  {g.name}
                </label>
                <Flags value={g.name} profile={profile} />
                {stock.includes(g.name) && <small>Already listed at home · Check quantity</small>}
                <label>
                  Line price ($)
                  <input
                    type="number"
                    min="0"
                    value={g.price}
                    onChange={(e) =>
                      patch({
                        groceries: k.groceries.map((v, j) =>
                          j === i ? { ...g, price: e.target.value } : v
                        ),
                      })
                    }
                  />
                </label>
                <div className="dw-actions">
                  <button onClick={() => inspect(g.name)}>Look up</button>
                  <button
                    onClick={() => patch({ groceries: k.groceries.filter((_, j) => j !== i) })}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
            <Tool
              href="/shopping-list"
              title="My other shopping lists"
              note="Open lists from your account and meal plans"
            />
            {profileLink}
          </>
        );
      case "compare":
        return (
          <>
            <div className="dw-actions">
              {products.map((_, i) => (
                <button key={i} aria-pressed={i === which} onClick={() => choose(i)}>
                  Product {i + 1}
                </button>
              ))}
            </div>
            <Scan purpose="label" key={which} onRead={(v) => productChange({ ingredients: v })} />
            <label>
              Product name
              <input
                value={active.name}
                onChange={(e) => productChange({ name: e.target.value })}
              />
            </label>
            <label>
              Ingredients and warnings
              <textarea
                value={active.ingredients}
                onChange={(e) => productChange({ ingredients: e.target.value })}
              />
            </label>
            <label>
              Same unit on both packs
              <select value={unit} onChange={(e) => measurement(e.target.value)}>
                <option>g</option>
                <option>ml</option>
                <option>oz</option>
                <option>count</option>
              </select>
            </label>
            <div className="dw-grid">
              {(["price", "quantity"] as const).map((f) => (
                <label key={f}>
                  {f === "price" ? "Pack price ($)" : "Pack size (" + unit + ")"}
                  <input
                    type="number"
                    min="0"
                    value={active[f]}
                    onChange={(e) => productChange({ [f]: e.target.value })}
                  />
                </label>
              ))}
            </div>
            <h2>Side by side</h2>
            <div className="dw-grid">
              {products.map((p, i) => (
                <div key={i} className="dw-stack">
                  <b>{p.name || "Product " + (i + 1)}</b>
                  <small>
                    {costs[i] === null
                      ? "Add price and size"
                      : money(costs[i]! * 100) + " / 100 " + unit}
                  </small>
                  <small>
                    {!p.ingredients
                      ? "Label missing"
                      : warnings[i].length
                        ? warnings[i].join(" · ")
                        : "No keyword match. Check full label."}
                  </small>
                  {list(p.ingredients).map((s) => (
                    <button
                      key={s}
                      className="underline text-left break-words"
                      onClick={() => inspect(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              ))}
            </div>
            {costs[0] != null && costs[1] != null && (
              <p>
                {costs[0] === costs[1]
                  ? "Same unit cost."
                  : "Product " + (costs[0] < costs[1] ? 1 : 2) + " costs less per unit."}{" "}
                {warnings.flat().length ? "Check the flagged ingredients before choosing." : ""}
              </p>
            )}
            {products.every(
              (p) =>
                p.ingredients.trim() &&
                !/unknown|unreadable|illegible|unclear|may contain|\?|…/i.test(p.ingredients)
            ) &&
              warnings.some((w) => w.length > 0) &&
              warnings.some((w) => !w.length) && (
                <p>
                  Review product {warnings[0].length ? 2 : 1} first. The other label matched a
                  restriction for {k.person}. This check can’t rule out an allergen.
                </p>
              )}
            {profileLink}
            {precaution}
            <button className="dw-chip" onClick={() => changeProducts([product, product])}>
              Clear comparison
            </button>
          </>
        );
      case "ingredient":
      case "nutrition":
        return (
          <>
            {area === "nutrition" && (
              <>
                <div className="dw-panel">
                  <span className="dw-kicker">Based on your meal log</span>
                  <h2>
                    {records.length} {records.length === 1 ? "meal" : "meals"} · {duration} days
                  </h2>
                  <p>
                    {covered.length
                      ? plant.length +
                        " of " +
                        covered.length +
                        (covered.length === 1
                          ? " logged meal mentions beans, lentils, chickpeas or soy foods."
                          : " meals with ingredients mention beans, lentils, chickpeas or soy foods.")
                      : "Add ingredients to see food patterns."}
                  </p>
                  <small>
                    Missing ingredients and unlogged meals stay unknown. Purchases never count as
                    meals.
                  </small>
                </div>
                <details>
                  <summary className="cursor-pointer py-3">Log a meal</summary>
                  <div className="dw-stack">
                    <input
                      aria-label="Meal name"
                      placeholder="Meal name"
                      value={text}
                      onChange={(e) => set(e.target.value)}
                    />
                    <textarea
                      aria-label="What you ate"
                      value={itemText}
                      onChange={(e) => enter(e.target.value)}
                      placeholder="Ingredients separated by commas"
                    />
                    {!user ? (
                      login
                    ) : (
                      <button
                        className="dw-primary"
                        disabled={
                          !!pendingMeal || !text.trim() || !list(itemText).length || log.isPending
                        }
                        onClick={() =>
                          log.mutate({
                            title: text,
                            items: list(itemText),
                            requestId: crypto.randomUUID(),
                            recipe: false,
                          })
                        }
                      >
                        Log what I ate
                      </button>
                    )}
                  </div>
                </details>
              </>
            )}
            <div className="dw-actions">
              {[7, 30, 90].map((d) => (
                <button key={d} aria-pressed={duration === d} onClick={() => span(d)}>
                  {d} days
                </button>
              ))}
            </div>
            <label>
              Look up an ingredient
              <input
                value={term}
                onChange={(e) => search(e.target.value)}
                placeholder="e.g. soy lecithin"
              />
            </label>
            {term.trim() && (
              <>
                <Flags value={term} profile={profile} />
                <IngredientNote name={term} />
                <h3>
                  {matched.length} matching {matched.length === 1 ? "meal" : "meals"}
                </h3>
                <small>
                  Exact name matches in your latest 100 logged meals, within this period. This
                  doesn’t measure amounts.
                </small>
                {matched.map((m) => (
                  <div key={m.id}>
                    {m.title} · {new Date(m.loggedAt!).toLocaleDateString()}
                  </div>
                ))}
                <button
                  className="dw-chip"
                  onClick={() =>
                    ask(
                      "Explain " +
                        term +
                        " in plain language, its purpose, relevant evidence and uncertainties. Please distinguish food allergy concerns from general effects, and show reliable sources if available."
                    )
                  }
                >
                  Explain this ingredient with DW
                </button>
                <a
                  href="https://www.fda.gov/food/food-labeling-nutrition/food-allergies"
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  FDA · Food allergies and labels ↗
                </a>
                <h3>Possible substitutions</h3>
                {showOptions}
                {precaution}
              </>
            )}
            {meals.isError && (
              <button onClick={() => meals.refetch()}>Meal history unavailable · Retry</button>
            )}
            {records.map((m) => (
              <details key={m.id}>
                <summary>
                  {m.title} · {new Date(m.loggedAt!).toLocaleDateString()}
                </summary>
                <div className="dw-actions">
                  {lineItems(m.items).map((i, n) => (
                    <button key={n} onClick={() => search(i)}>
                      {i}
                    </button>
                  ))}
                </div>
              </details>
            ))}
            {profileLink}
          </>
        );
      default:
        return (
          <>
            <div className="dw-line">
              <h2>This week</h2>
              <JourneyLink href="/meal-prep">Meal plan ›</JourneyLink>
            </div>
            <div className="dw-panel">
              <span className="dw-kicker">
                {recipe ? "Continue cooking" : personal.meal ? "Your meal plan" : "Your kitchen"}
              </span>
              <h3>{recipe?.name ?? personal.meal?.title ?? "What can I make?"}</h3>
              <small>
                {stock.length
                  ? stock.length + " items across your kitchen"
                  : "Start with any shelf, including your pantry."}
              </small>
              <div className="dw-actions">
                {recipe && (
                  <JourneyLink href={path("recipe")}>Resume step {k.step + 1}</JourneyLink>
                )}
                <JourneyLink className="dw-primary" href={path("kitchen")}>
                  <Camera size={18} />
                  Scan my kitchen
                </JourneyLink>
              </div>
            </div>
            <h2>Your tools</h2>
            <div className="dw-grid">
              <Tool
                icon={<Apple />}
                href={path("kitchen")}
                title="Fridge & pantry"
                note={stock.length + " items on hand"}
              />
              <Tool
                icon={<ShoppingBasket />}
                href={path("groceries")}
                title="Groceries"
                note={k.groceries.length + " items · " + money(total) + " in cart"}
              />
              <Tool
                icon={<HeartPulse />}
                href={path("nutrition")}
                title="Nutrition"
                note={meals.isSuccess ? recent.length + " meals in 7 days" : "Look for patterns"}
              />
              <Tool
                icon={<ChefHat />}
                href={recipe ? path("recipe") : "/cook-session"}
                title="Cook with DW"
                note={recipe?.name ?? "Start a guided recipe"}
              />
              <Tool
                icon={<Leaf />}
                href={path("ingredient")}
                title="Ingredients"
                note="Look up a food or swap"
              />
              <Tool
                icon={<Notebook />}
                href="/meal-prep"
                title="Plan meals"
                note={personal.meal?.title ?? "Your recipe library"}
              />
            </div>
            {profileLink}
            <VideoSearch initial="Pantry meal prep techniques" />
            {k.saved.length > 0 && <h2>Saved recipes</h2>}
            {k.saved.map((r) => (
              <Tool key={r.name} title={r.name} action={() => pick(r)} />
            ))}
          </>
        );
    }
  };
  return (
    <Scene
      title={names[area]}
      caption={
        area === "diet"
          ? "Ingredients, allergies and dietary preferences."
          : area === "food"
            ? "Plan, shop and cook with what you have."
            : undefined
      }
      fallback={area === "food" ? path("physical") : path("food")}
    >
      {failed && <p role="alert">Storage unavailable. Edits may be lost when you leave.</p>}
      {content()}
      {note && <p role="status">{note}</p>}
      {(inRecipe || area === "nutrition") && pendingMeal && !log.isPending && (
        <div className="dw-panel" role="status">
          <p>Save unconfirmed · {pendingMeal.title}</p>
          <button className="dw-primary" onClick={() => log.mutate(pendingMeal)}>
            Retry saved meal
          </button>
        </div>
      )}
      {receiptError && (
        <small role="alert">
          Device storage unavailable. Check Nutrition before logging again.
        </small>
      )}
      {log.isError && (
        <small role="alert">Couldn’t confirm that meal. Check your history before retrying.</small>
      )}
      {user ? (
        <small>Kitchen profiles, inventory, cart and drafts stay on this device.</small>
      ) : (
        <small>
          Guest kitchen changes are temporary.{" "}
          {!isBundledIOS() && <JourneyLink
            className="underline"
            href={"/login?returnTo=" + encodeURIComponent(path(area))}
          >
            Sign in or create an account
          </JourneyLink>}
        </small>
      )}
    </Scene>
  );
}
