import {
  mealStorage,
  resourceStorage
} from "@/lib/guest-storage";
import { useAuth } from "@/hooks/use-auth";
import { TogetherButton } from "@/components/together";
import { useState, useRef, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { MealPlan, Meal } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { PageHeader } from "@/components/page-header";
import { useToast } from "@/hooks/use-toast";
import { usePageMeta } from "@/hooks/use-page-meta";
import { JourneyLink, useJourneyNavigation } from "@/lib/journey-navigation";
import { homeChatIntentHref } from "@/features/home/home-chat-intent";
import { AddToSheet, type AddToSheetItem } from "@/components/add-to-sheet";
import { 
  Utensils, 
  Settings2, 
  Leaf, 
  Clock, 
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Sparkles,
  Check,
  ArrowRightLeft,
  ShoppingBag,
  ChefHat,
  Search,
  X,
  Info,
  Play,
  Video,
  Timer,
  Users,
  Heart,
  Calendar,
  Zap,
  Plus,
  Link2,
  FileText,
  Trash2,
  ExternalLink,
  History,
  Loader2,
  Wand2
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getBodyProfile,
  getSavedRoutinesByType,
  saveRoutine,
  getDimensionSignals,
  deleteRecipe,
  toggleRecipeFavorite,
  type MealPrepPreferences,
  type DietaryStyle,
  type SavedRoutine,
  type UserResource,
  type SavedRecipe,
  type GroceryList,
  type GroceryItem
} from "@/lib/guest-storage";
import { ResourceFormDialog } from "@/components/resource-form-dialog";
import { DocumentImportFlow } from "@/components/document-import-flow";
import { PlanningScopeDialog, usePlanningScope } from "@/components/planning-scope-dialog";
import { InAppSearch, type SearchResult } from "@/components/in-app-search";
import { IngredientSubstitutesDialog } from "@/components/ingredient-substitutes-dialog";
import { BannedIngredientsButton, BannedIngredientsManager } from "@/components/banned-ingredients-manager";
import {
  rotateContent,
  getRotationIndex,
  getSoftOnboardingMood,
  type PlanningHorizon
} from "@/lib/guest-storage";
import { getCurrentEnergyContext, type EnergyLevel } from "@/lib/energy-context";

interface NutritionAIPick {
  id: string;
  title: string;
  duration: number;
  tag: string;
  why: string;
  ingredients: string[];
  instructions: string[];
  nutrition: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber?: number;
  };
}

const NUTRITION_AI_PICKS: Record<EnergyLevel, NutritionAIPick[]> = {
  low: [
    {
      id: "low-1",
      title: "Quick Smoothie Bowl",
      duration: 5,
      tag: "Quick",
      why: "Notice if your energy feels low. This takes minimal effort and still supports your nutrition.",
      ingredients: [
        "1 frozen banana",
        "1/2 cup frozen mixed berries",
        "1/2 cup milk (or plant milk)",
        "1 tbsp nut or seed butter",
        "2 tbsp granola",
        "1 tsp chia seeds",
      ],
      instructions: [
        "Blend banana, berries, and milk until thick and creamy",
        "Pour into a bowl",
        "Top with nut butter, granola, and chia seeds",
        "Eat immediately while cold",
      ],
      nutrition: { calories: 320, protein: 9, carbs: 48, fat: 11, fiber: 7 },
    },
    {
      id: "low-2",
      title: "Overnight Oats",
      duration: 5,
      tag: "Prep Ahead",
      why: "Notice if tomorrow feels heavy. Prep the night before so it's one less thing to think about.",
      ingredients: [
        "1/2 cup rolled oats",
        "1/2 cup milk (or plant milk)",
        "1/4 cup Greek yogurt",
        "1 tbsp honey or maple syrup",
        "1 tbsp chia seeds",
        "1/4 cup berries or sliced fruit",
      ],
      instructions: [
        "Combine oats, milk, yogurt, and sweetener in a jar",
        "Stir in chia seeds",
        "Cover and refrigerate at least 4 hours (overnight is best)",
        "Top with berries before serving",
      ],
      nutrition: { calories: 350, protein: 15, carbs: 52, fat: 10, fiber: 8 },
    },
    {
      id: "low-3",
      title: "Simple Grain Bowl",
      duration: 10,
      tag: "Balanced",
      why: "Notice how a quick, balanced meal can restore your energy without demanding too much.",
      ingredients: [
        "1 cup pre-cooked rice or quinoa",
        "1/2 cup canned chickpeas, drained",
        "1 cup baby spinach",
        "1/4 avocado, sliced",
        "2 tbsp hummus",
        "Squeeze of lemon, salt, pepper",
      ],
      instructions: [
        "Warm the grain in the microwave for 1 minute",
        "Top with spinach so it wilts slightly",
        "Add chickpeas and avocado",
        "Dollop with hummus, finish with lemon, salt, and pepper",
      ],
      nutrition: { calories: 420, protein: 14, carbs: 58, fat: 14, fiber: 11 },
    },
  ],
  medium: [
    {
      id: "med-1",
      title: "Balanced Protein Bowl",
      duration: 20,
      tag: "Balanced",
      why: "Notice that you have enough energy to engage without pushing. This keeps things balanced.",
      ingredients: [
        "4 oz chicken breast or tofu",
        "1/2 cup cooked brown rice",
        "1 cup roasted vegetables (peppers, zucchini)",
        "2 tbsp tahini or yogurt sauce",
        "Handful of greens",
        "Salt, pepper, olive oil",
      ],
      instructions: [
        "Season protein with salt and pepper, pan-sear 4-5 min per side",
        "Warm rice and roasted vegetables",
        "Layer greens, rice, vegetables in a bowl",
        "Slice protein and place on top",
        "Drizzle with sauce and serve",
      ],
      nutrition: { calories: 480, protein: 35, carbs: 42, fat: 18, fiber: 7 },
    },
    {
      id: "med-2",
      title: "Sheet Pan Dinner",
      duration: 25,
      tag: "Easy",
      why: "Notice if you want something easy. One pan, minimal cleanup works for steady energy days.",
      ingredients: [
        "4 oz chicken thighs or chickpeas",
        "1 cup baby potatoes, halved",
        "1 cup broccoli florets",
        "1/2 red onion, sliced",
        "2 tbsp olive oil",
        "Garlic powder, paprika, salt, pepper",
      ],
      instructions: [
        "Preheat oven to 425F",
        "Toss everything on a sheet pan with oil and seasonings",
        "Roast 20-25 min, stirring once, until potatoes are tender",
        "Serve directly from the pan",
      ],
      nutrition: { calories: 460, protein: 28, carbs: 38, fat: 20, fiber: 6 },
    },
    {
      id: "med-3",
      title: "Mediterranean Salad",
      duration: 15,
      tag: "Fresh",
      why: "Notice how fresh ingredients can support your energy throughout the day.",
      ingredients: [
        "2 cups chopped romaine",
        "1/2 cucumber, diced",
        "1/2 cup cherry tomatoes, halved",
        "1/4 cup kalamata olives",
        "1/4 cup feta cheese, crumbled",
        "1/4 cup canned chickpeas",
        "2 tbsp olive oil, 1 tbsp red wine vinegar, oregano",
      ],
      instructions: [
        "Whisk olive oil, vinegar, oregano, salt, and pepper",
        "Combine romaine, cucumber, tomatoes, olives, and chickpeas in a bowl",
        "Top with feta",
        "Drizzle with dressing and toss gently",
      ],
      nutrition: { calories: 380, protein: 13, carbs: 24, fat: 26, fiber: 7 },
    },
  ],
  high: [
    {
      id: "high-1",
      title: "High-Protein Meal Prep",
      duration: 30,
      tag: "Protein",
      why: "Notice that your energy is up. Use it to prep meals that support your goals.",
      ingredients: [
        "1 lb chicken breast, cubed",
        "1 cup quinoa, dry",
        "2 cups broccoli florets",
        "1 red bell pepper, sliced",
        "2 tbsp olive oil",
        "Garlic, lemon, salt, pepper",
      ],
      instructions: [
        "Cook quinoa according to package (about 15 min)",
        "Toss chicken with olive oil, garlic, salt, and pepper",
        "Roast chicken at 400F for 18-20 min until 165F internal",
        "Steam or roast broccoli and pepper until tender-crisp",
        "Divide into 4 containers with quinoa, vegetables, and chicken",
        "Finish each portion with a squeeze of lemon",
      ],
      nutrition: { calories: 520, protein: 42, carbs: 48, fat: 16, fiber: 7 },
    },
    {
      id: "high-2",
      title: "Buddha Bowl with Tofu",
      duration: 25,
      tag: "Plant-Based",
      why: "Notice if you have capacity for something more involved. This recipe is worth the effort.",
      ingredients: [
        "4 oz firm tofu, cubed",
        "1/2 cup cooked quinoa",
        "1/2 sweet potato, cubed",
        "1 cup baby spinach",
        "1/4 cup chickpeas",
        "2 tbsp tahini, 1 tbsp lemon juice, 1 tsp maple syrup",
      ],
      instructions: [
        "Press tofu 10-15 min, then cube",
        "Toss tofu and sweet potato with oil, salt, pepper",
        "Roast at 400F for 20-25 min, flipping once",
        "Whisk tahini, lemon, maple, and 2-3 tbsp water for dressing",
        "Layer quinoa, spinach, sweet potato, chickpeas, and tofu in a bowl",
        "Drizzle with tahini dressing",
      ],
      nutrition: { calories: 510, protein: 22, carbs: 56, fat: 22, fiber: 11 },
    },
    {
      id: "high-3",
      title: "Batch Cooking Session",
      duration: 45,
      tag: "Prep Ahead",
      why: "Notice how channeling high energy into batch prep sets you up for the week ahead.",
      ingredients: [
        "2 cups brown rice, dry",
        "1 lb ground turkey or lentils",
        "2 large sweet potatoes, cubed",
        "1 head broccoli, in florets",
        "1 onion, diced; 2 cloves garlic, minced",
        "Olive oil, cumin, paprika, salt, pepper",
      ],
      instructions: [
        "Start brown rice (about 35-40 min)",
        "Toss sweet potatoes and broccoli with oil and spices, roast at 425F for 25 min",
        "Saute onion and garlic, then brown turkey (or simmer lentils) with cumin and paprika",
        "Cool everything fully before portioning",
        "Divide into 4-5 containers with rice, vegetables, and protein",
        "Refrigerate up to 4 days or freeze portions for later",
      ],
      nutrition: { calories: 540, protein: 32, carbs: 62, fat: 18, fiber: 10 },
    },
  ],
};

// Categories for Nutrition guided experience
interface NutritionCategory {
  id: string;
  title: string;
  description: string;
  icon: string;
}

const NUTRITION_CATEGORIES: NutritionCategory[] = [
  { id: "meal-plans", title: "Meal Plans", description: "Full day meal planning", icon: "calendar" },
  { id: "meal-prep", title: "Meal Prep Ideas", description: "Batch cooking & prep tips", icon: "chef" },
  { id: "alternatives", title: "Ingredient Alternatives", description: "Swap suggestions", icon: "swap" },
  { id: "grocery", title: "Grocery Builder", description: "Build your shopping list", icon: "cart" },
];

// Filter types for Nutrition
type DietFilter = "any" | "vegan" | "vegetarian" | "gluten-free";
type PrepTimeFilter = "any" | "quick" | "medium" | "longer";
type FocusFilter = "any" | "high-protein" | "balanced" | "light";

type EffortLevel = "any" | "minimal" | "moderate" | "involved";
type MealType = "any" | "breakfast" | "lunch" | "dinner";

const DIETARY_STYLES: { id: DietaryStyle; label: string; description: string }[] = [
  { id: "omnivore", label: "Omnivore", description: "All foods" },
  { id: "vegetarian", label: "Vegetarian", description: "No meat" },
  { id: "vegan", label: "Vegan", description: "Plant-based only" },
  { id: "pescatarian", label: "Pescatarian", description: "Fish & vegetables" },
  { id: "keto", label: "Keto", description: "Low carb, high fat" },
  { id: "paleo", label: "Paleo", description: "Whole foods focus" },
];

const COMMON_RESTRICTIONS = [
  "Gluten-free",
  "Dairy-free",
  "Nut-free",
  "Soy-free",
  "Low sodium",
  "No red meat",
  "No shellfish",
  "Low sugar",
];

interface MealNutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
}

interface MealPlanData {
  title: string;
  description: string;
  meals: {
    name: string;
    prepTime: number;
    ingredients: string[];
    instructions: string[];
    nutrition: {
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
    };
  }[];
  tags: string[];
}

// Helper function to compute total nutrition from meals
const getTotalNutrition = (plan: MealPlanData) => {
  return plan.meals.reduce(
    (total, meal) => {
      if (meal.nutrition) {
        return {
          calories: total.calories + meal.nutrition.calories,
          protein: total.protein + meal.nutrition.protein,
          carbs: total.carbs + meal.nutrition.carbs,
          fat: total.fat + meal.nutrition.fat,
        };
      }
      return total;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
};

const SAMPLE_MEAL_PLANS: MealPlanData[] = [
  {
    title: "Balanced Day",
    description: "Nutritious meals for steady energy",
    meals: [
      {
        name: "Overnight Oats with Berries",
        prepTime: 5,
        ingredients: ["1/2 cup rolled oats", "1/2 cup milk (or plant milk)", "1/4 cup Greek yogurt", "1 tbsp honey", "1/4 cup mixed berries", "1 tbsp chia seeds"],
        instructions: ["Combine oats, milk, yogurt, and honey in a jar", "Stir in chia seeds", "Top with berries", "Refrigerate overnight (or at least 4 hours)", "Enjoy cold or heat for 2 minutes"],
        nutrition: {
          calories: 350,
          protein: 15,
          carbs: 52,
          fat: 10
        }
      },
      {
        name: "Grilled Chicken Salad",
        prepTime: 20,
        ingredients: ["4 oz chicken breast", "2 cups mixed greens", "1/4 cup cherry tomatoes", "1/4 cucumber sliced", "2 tbsp olive oil", "1 tbsp lemon juice", "Salt and pepper"],
        instructions: ["Season chicken with salt and pepper", "Grill chicken 6-7 min per side until cooked through", "Let rest 5 min, then slice", "Arrange greens and vegetables in bowl", "Top with sliced chicken", "Drizzle with olive oil and lemon"],
        nutrition: {
          calories: 380,
          protein: 35,
          carbs: 8,
          fat: 24
        }
      },
      {
        name: "Salmon with Quinoa",
        prepTime: 25,
        ingredients: ["4 oz salmon fillet", "1/2 cup quinoa", "1 cup broccoli florets", "1 tbsp olive oil", "Lemon wedge", "Fresh dill", "Salt and pepper"],
        instructions: ["Cook quinoa according to package (about 15 min)", "Season salmon with salt, pepper, dill", "Pan-sear salmon 4 min per side", "Steam broccoli until tender-crisp (5 min)", "Plate quinoa, top with salmon and broccoli", "Squeeze lemon over and serve"],
        nutrition: {
          calories: 520,
          protein: 38,
          carbs: 42,
          fat: 20
        }
      }
    ],
    tags: ["balanced", "high-protein", "meal-prep-friendly"],
  },
  {
    title: "Quick & Easy",
    description: "Simple meals under 30 minutes",
    meals: [
      {
        name: "Smoothie Bowl",
        prepTime: 5,
        ingredients: ["1 frozen banana", "1/2 cup frozen berries", "1/4 cup milk", "2 tbsp granola", "1 tbsp nut butter", "Fresh fruit for topping"],
        instructions: ["Blend banana, berries, and milk until thick", "Pour into bowl", "Top with granola, nut butter, and fresh fruit", "Enjoy immediately"],
        nutrition: {
          calories: 320,
          protein: 8,
          carbs: 48,
          fat: 12
        }
      },
      {
        name: "Veggie Hummus Wrap",
        prepTime: 10,
        ingredients: ["1 large tortilla", "3 tbsp hummus", "1/4 avocado sliced", "1/4 cup shredded carrots", "1/4 cup cucumber", "Handful spinach", "Sprouts (optional)"],
        instructions: ["Spread hummus on tortilla", "Layer vegetables in center", "Fold sides in, then roll tightly", "Slice in half diagonally", "Wrap in foil for meal prep"],
        nutrition: {
          calories: 340,
          protein: 11,
          carbs: 45,
          fat: 14
        }
      },
      {
        name: "Quick Vegetable Stir-Fry",
        prepTime: 15,
        ingredients: ["2 cups mixed vegetables", "2 tbsp soy sauce", "1 tbsp sesame oil", "1 clove garlic minced", "1 tsp ginger", "Cooked rice or noodles"],
        instructions: ["Heat sesame oil in wok or pan over high heat", "Add garlic and ginger, cook 30 seconds", "Add vegetables, stir-fry 5-7 minutes", "Add soy sauce, toss to coat", "Serve over rice or noodles"],
        nutrition: {
          calories: 280,
          protein: 7,
          carbs: 38,
          fat: 11
        }
      }
    ],
    tags: ["quick", "beginner-friendly", "minimal-prep"],
  },
  {
    title: "High Protein",
    description: "For muscle building and recovery",
    meals: [
      {
        name: "Egg White Omelette",
        prepTime: 10,
        ingredients: ["4 egg whites", "1/4 cup spinach", "2 tbsp feta cheese", "1/4 cup mushrooms", "Salt and pepper", "Cooking spray"],
        instructions: ["Whisk egg whites with salt and pepper", "Heat pan with cooking spray over medium", "Pour in egg whites, let set 2 min", "Add spinach, mushrooms, and feta to one half", "Fold omelette in half, cook 1 more minute", "Slide onto plate"],
        nutrition: {
          calories: 145,
          protein: 22,
          carbs: 4,
          fat: 4
        }
      },
      {
        name: "Turkey & Avocado Bowl",
        prepTime: 15,
        ingredients: ["5 oz ground turkey", "1/2 avocado", "1/2 cup brown rice", "1/4 cup black beans", "Salsa", "Lime juice"],
        instructions: ["Cook brown rice if not prepped", "Brown ground turkey in skillet, season with cumin", "Arrange rice in bowl", "Top with turkey, beans, sliced avocado", "Add salsa and squeeze of lime"],
        nutrition: {
          calories: 480,
          protein: 38,
          carbs: 42,
          fat: 16
        }
      },
      {
        name: "Lean Beef Stir-Fry",
        prepTime: 20,
        ingredients: ["5 oz lean beef strips", "1 cup bell peppers", "1/2 cup snap peas", "2 tbsp soy sauce", "1 tbsp oyster sauce", "Garlic and ginger"],
        instructions: ["Slice beef into thin strips", "Heat oil in wok over high heat", "Sear beef 2-3 min, remove and set aside", "Stir-fry vegetables 3-4 min", "Return beef, add sauces", "Toss together and serve over rice"],
        nutrition: {
          calories: 380,
          protein: 40,
          carbs: 18,
          fat: 16
        }
      }
    ],
    tags: ["high-protein", "muscle-building", "post-workout"],
  },
  {
    title: "Plant Power",
    description: "Delicious plant-based options",
    meals: [
      {
        name: "Acai Bowl",
        prepTime: 5,
        ingredients: ["1 acai packet (frozen)", "1/2 banana", "1/4 cup plant milk", "Granola", "Coconut flakes", "Fresh berries", "Chia seeds"],
        instructions: ["Blend acai, banana, and milk until thick", "Pour into bowl", "Top with granola, coconut, berries, chia", "Eat immediately while cold"],
        nutrition: {
          calories: 310,
          protein: 6,
          carbs: 52,
          fat: 10
        }
      },
      {
        name: "Buddha Bowl with Tofu",
        prepTime: 25,
        ingredients: ["4 oz firm tofu", "1/2 cup quinoa", "1/4 cup chickpeas", "1/2 cup roasted vegetables", "Tahini dressing", "Fresh greens"],
        instructions: ["Press tofu 15 min, cube and bake at 400F for 20 min", "Cook quinoa", "Roast vegetables (sweet potato, broccoli)", "Arrange all in bowl on bed of greens", "Drizzle with tahini dressing"],
        nutrition: {
          calories: 450,
          protein: 20,
          carbs: 54,
          fat: 18
        }
      },
      {
        name: "Lentil Curry",
        prepTime: 30,
        ingredients: ["1 cup red lentils", "1 can coconut milk", "2 tbsp curry paste", "1 onion diced", "2 cloves garlic", "1 can diced tomatoes", "Spinach"],
        instructions: ["Saute onion and garlic until soft", "Add curry paste, cook 1 min", "Add lentils, tomatoes, coconut milk, 2 cups water", "Simmer 20-25 min until lentils tender", "Stir in spinach at end", "Serve over rice or with naan"],
        nutrition: {
          calories: 420,
          protein: 18,
          carbs: 48,
          fat: 18
        }
      }
    ],
    tags: ["vegan", "plant-based", "high-fiber"],
  },
  {
    title: "Budget Friendly",
    description: "Nutritious meals that are easy on the wallet",
    meals: [
      {
        name: "Rice and Beans Bowl",
        prepTime: 20,
        ingredients: ["1 cup rice", "1 can black beans", "1/2 onion", "Cumin and chili powder", "Salsa", "Cilantro", "Lime"],
        instructions: ["Cook rice according to package", "Saute onion, add beans and spices", "Heat through 5 min", "Serve beans over rice", "Top with salsa, cilantro, lime"],
        nutrition: {
          calories: 390,
          protein: 14,
          carbs: 72,
          fat: 3
        }
      },
      {
        name: "Egg Fried Rice",
        prepTime: 15,
        ingredients: ["2 cups day-old rice", "2 eggs", "1/2 cup frozen peas and carrots", "3 tbsp soy sauce", "Sesame oil", "Green onions"],
        instructions: ["Scramble eggs in wok, set aside", "Add more oil, fry cold rice until heated", "Add frozen vegetables", "Return eggs, add soy sauce", "Finish with sesame oil and green onions"],
        nutrition: {
          calories: 410,
          protein: 16,
          carbs: 62,
          fat: 10
        }
      },
      {
        name: "Lentil Soup with Bread",
        prepTime: 30,
        ingredients: ["1 cup green lentils", "1 onion", "2 carrots", "2 celery stalks", "4 cups broth", "Crusty bread", "Bay leaf"],
        instructions: ["Saute diced onion, carrots, celery", "Add lentils, broth, bay leaf", "Simmer 25-30 min until lentils soft", "Season with salt and pepper", "Serve with crusty bread for dipping"],
        nutrition: {
          calories: 350,
          protein: 16,
          carbs: 58,
          fat: 4
        }
      }
    ],
    tags: ["budget-friendly", "affordable", "pantry-staples"],
  },
];

interface IngredientAlternative {
  original: string;
  alternatives: {
    name: string;
    type: "homemade" | "store";
    forRestrictions: string[];
    description: string;
    howToMake?: string;
    whereToBuy?: string;
  }[];
}

const INGREDIENT_ALTERNATIVES: IngredientAlternative[] = [
  {
    original: "Milk",
    alternatives: [
      { 
        name: "Oat Milk", 
        type: "homemade", 
        forRestrictions: ["Dairy-free", "Nut-free"],
        description: "Creamy, slightly sweet, great for coffee",
        howToMake: "Blend 1 cup rolled oats with 4 cups water for 30 seconds. Strain through cheesecloth. Add pinch of salt and vanilla."
      },
      { 
        name: "Oat Milk", 
        type: "store", 
        forRestrictions: ["Dairy-free", "Nut-free"],
        description: "Creamy, slightly sweet, great for coffee",
        whereToBuy: "Oatly, Planet Oat, Chobani - available at most grocery stores"
      },
      { 
        name: "Coconut Milk", 
        type: "homemade", 
        forRestrictions: ["Dairy-free", "Nut-free", "Soy-free"],
        description: "Rich and creamy, tropical flavor",
        howToMake: "Blend 2 cups shredded coconut with 4 cups hot water. Strain through cheesecloth. Refrigerate."
      },
      { 
        name: "Rice Milk", 
        type: "store", 
        forRestrictions: ["Dairy-free", "Nut-free", "Soy-free"],
        description: "Light and naturally sweet",
        whereToBuy: "Rice Dream, Pacific Foods - most grocery stores"
      },
    ]
  },
  {
    original: "Chicken",
    alternatives: [
      { 
        name: "Jackfruit", 
        type: "store", 
        forRestrictions: ["Vegetarian", "Vegan"],
        description: "Shredded texture similar to pulled chicken",
        whereToBuy: "Canned in water/brine at Asian markets or Whole Foods"
      },
      { 
        name: "Lion's Mane Mushroom", 
        type: "store", 
        forRestrictions: ["Vegetarian", "Vegan"],
        description: "Meaty texture, absorbs flavors well",
        whereToBuy: "Fresh at specialty stores, dried online"
      },
      { 
        name: "Seitan", 
        type: "homemade", 
        forRestrictions: ["Vegetarian", "Vegan", "Soy-free"],
        description: "High protein wheat gluten with chewy texture",
        howToMake: "Mix vital wheat gluten with broth and seasonings. Knead, shape, and simmer 45 min."
      },
      { 
        name: "Tofu (pressed)", 
        type: "store", 
        forRestrictions: ["Vegetarian", "Vegan", "Gluten-free"],
        description: "Versatile, takes on any flavor",
        whereToBuy: "Extra-firm tofu, press 30 min before cooking"
      },
    ]
  },
  {
    original: "Eggs",
    alternatives: [
      { 
        name: "Flax Egg", 
        type: "homemade", 
        forRestrictions: ["Vegan", "Dairy-free"],
        description: "Great for baking, binding",
        howToMake: "Mix 1 tbsp ground flax + 3 tbsp water. Let sit 5 min until gel-like."
      },
      { 
        name: "Chia Egg", 
        type: "homemade", 
        forRestrictions: ["Vegan", "Dairy-free"],
        description: "Similar to flax, slightly more binding",
        howToMake: "Mix 1 tbsp chia seeds + 3 tbsp water. Let sit 5 min."
      },
      { 
        name: "JUST Egg", 
        type: "store", 
        forRestrictions: ["Vegan", "Dairy-free"],
        description: "Scrambles and cooks like real eggs",
        whereToBuy: "Most grocery stores in refrigerated section"
      },
      { 
        name: "Silken Tofu", 
        type: "store", 
        forRestrictions: ["Vegan", "Dairy-free", "Gluten-free"],
        description: "Blend for creamy dishes, quiches",
        whereToBuy: "Any grocery store, shelf-stable or refrigerated"
      },
    ]
  },
  {
    original: "Butter",
    alternatives: [
      { 
        name: "Coconut Oil", 
        type: "store", 
        forRestrictions: ["Dairy-free", "Vegan"],
        description: "1:1 replacement, slight coconut flavor",
        whereToBuy: "Any grocery store - refined has less coconut taste"
      },
      { 
        name: "Olive Oil", 
        type: "store", 
        forRestrictions: ["Dairy-free", "Vegan"],
        description: "For savory dishes, use 3/4 amount",
        whereToBuy: "Any grocery store"
      },
      { 
        name: "Vegan Butter", 
        type: "store", 
        forRestrictions: ["Dairy-free", "Vegan"],
        description: "Closest to real butter taste",
        whereToBuy: "Earth Balance, Miyoko's - most stores"
      },
    ]
  },
  {
    original: "Cheese",
    alternatives: [
      { 
        name: "Nutritional Yeast", 
        type: "store", 
        forRestrictions: ["Dairy-free", "Vegan", "Gluten-free"],
        description: "Cheesy, nutty flavor for sauces",
        whereToBuy: "Health food stores, Bragg brand common"
      },
      { 
        name: "Cashew Cheese", 
        type: "homemade", 
        forRestrictions: ["Dairy-free", "Vegan"],
        description: "Creamy, spreadable, rich flavor",
        howToMake: "Blend soaked cashews with lemon, garlic, nutritional yeast, salt."
      },
      { 
        name: "Vegan Shreds", 
        type: "store", 
        forRestrictions: ["Dairy-free", "Vegan"],
        description: "Melts for pizza, nachos",
        whereToBuy: "Violife, Daiya, Follow Your Heart - most stores"
      },
    ]
  },
  {
    original: "Wheat Flour",
    alternatives: [
      { 
        name: "Almond Flour", 
        type: "store", 
        forRestrictions: ["Gluten-free"],
        description: "Nutty, moist baked goods",
        whereToBuy: "Bob's Red Mill, any grocery store"
      },
      { 
        name: "Oat Flour", 
        type: "homemade", 
        forRestrictions: ["Gluten-free", "Nut-free"],
        description: "Mild flavor, good for cookies",
        howToMake: "Blend certified gluten-free oats until fine powder."
      },
      { 
        name: "Coconut Flour", 
        type: "store", 
        forRestrictions: ["Gluten-free", "Nut-free"],
        description: "Absorbent - use 1/4 amount, add extra liquid",
        whereToBuy: "Any grocery store baking aisle"
      },
    ]
  },
];

interface CookingVideo {
  id: string;
  title: string;
  description: string;
  duration: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  servings: number;
  category: string;
  youtubeVideoId?: string;
  youtubeSearch: string;
  tags: string[];
}

// Helper to construct YouTube thumbnail URL from video ID
const getYouTubeThumbnail = (videoId: string, size: "default" | "medium" | "high" = "medium") => {
  const sizeMap = { default: "default", medium: "mqdefault", high: "hqdefault" };
  return `https://i.ytimg.com/vi/${videoId}/${sizeMap[size]}.jpg`;
};

const COOKING_VIDEOS: CookingVideo[] = [
  {
    id: "meal-prep-basics",
    title: "Weekly Meal Prep Basics",
    description: "Learn the fundamentals of preparing a week's worth of healthy meals in 2 hours",
    duration: "15:00",
    difficulty: "beginner",
    servings: 5,
    category: "Meal Prep",
    youtubeVideoId: "86dLBiKpuUw",
    youtubeSearch: "weekly meal prep basics healthy beginner",
    tags: ["beginner", "time-saving", "batch-cooking"],
  },
  {
    id: "overnight-oats-5-ways",
    title: "Overnight Oats 5 Ways",
    description: "Quick breakfast ideas that take 5 minutes to prepare the night before",
    duration: "8:30",
    difficulty: "beginner",
    servings: 1,
    category: "Breakfast",
    youtubeVideoId: "hLYofk9gkGc",
    youtubeSearch: "overnight oats recipe easy breakfast",
    tags: ["quick", "breakfast", "no-cook"],
  },
  {
    id: "protein-bowl-mastery",
    title: "Build the Perfect Protein Bowl",
    description: "Create balanced, satisfying bowls with lean proteins and fresh vegetables",
    duration: "12:00",
    difficulty: "beginner",
    servings: 2,
    category: "Lunch",
    youtubeVideoId: "aQvpPxQxoqo",
    youtubeSearch: "healthy protein bowl recipe meal prep",
    tags: ["high-protein", "balanced", "customizable"],
  },
  {
    id: "sheet-pan-dinners",
    title: "One-Pan Dinners for Busy Nights",
    description: "Simple sheet pan meals that cook while you relax - minimal cleanup required",
    duration: "10:45",
    difficulty: "beginner",
    servings: 4,
    category: "Dinner",
    youtubeVideoId: "UErCfP2OEMY",
    youtubeSearch: "sheet pan dinner recipes easy healthy",
    tags: ["easy", "family-friendly", "minimal-cleanup"],
  },
  {
    id: "plant-based-proteins",
    title: "Cooking with Plant-Based Proteins",
    description: "How to prepare tofu, tempeh, and legumes for maximum flavor and texture",
    duration: "18:00",
    difficulty: "intermediate",
    servings: 4,
    category: "Plant-Based",
    youtubeVideoId: "RKiDKRo_1ec",
    youtubeSearch: "plant based protein cooking tofu tempeh",
    tags: ["vegan", "vegetarian", "protein"],
  },
  {
    id: "healthy-smoothies",
    title: "Nutrient-Packed Smoothies",
    description: "Blend delicious smoothies that support energy and wellness throughout the day",
    duration: "7:00",
    difficulty: "beginner",
    servings: 1,
    category: "Smoothies",
    youtubeVideoId: "H2fL2BjpPkM",
    youtubeSearch: "healthy smoothie recipes energy boost",
    tags: ["quick", "breakfast", "energy"],
  },
  {
    id: "budget-friendly-meals",
    title: "Eating Well on a Budget",
    description: "Nutritious meals using affordable pantry staples and seasonal produce",
    duration: "14:30",
    difficulty: "beginner",
    servings: 4,
    category: "Budget",
    youtubeVideoId: "UJXADdPDq6U",
    youtubeSearch: "budget meal prep cheap healthy eating",
    tags: ["budget-friendly", "pantry", "affordable"],
  },
  {
    id: "quick-stir-fry",
    title: "15-Minute Stir-Fry Mastery",
    description: "Master the wok for fast, flavorful meals any night of the week",
    duration: "11:00",
    difficulty: "intermediate",
    servings: 2,
    category: "Quick Meals",
    youtubeVideoId: "Ka_c8fQ3mJU",
    youtubeSearch: "quick stir fry recipe healthy dinner",
    tags: ["quick", "asian-inspired", "vegetables"],
  },
  {
    id: "healthy-snacks",
    title: "Snacks That Fuel Your Day",
    description: "Prepare satisfying snacks that keep energy steady between meals",
    duration: "9:00",
    difficulty: "beginner",
    servings: 4,
    category: "Snacks",
    youtubeVideoId: "NxGSPmXnGKM",
    youtubeSearch: "healthy snack ideas energy boost",
    tags: ["snacks", "energy", "portable"],
  },
  {
    id: "salad-dressings",
    title: "Homemade Dressings in Minutes",
    description: "Create fresh, flavorful dressings without preservatives or added sugars",
    duration: "6:00",
    difficulty: "beginner",
    servings: 8,
    category: "Basics",
    youtubeVideoId: "P_BUWA1eTsU",
    youtubeSearch: "homemade salad dressing recipes healthy",
    tags: ["basics", "homemade", "healthy"],
  },
];

const VIDEO_CATEGORIES = [
  "All",
  "Meal Prep",
  "Breakfast",
  "Lunch",
  "Dinner",
  "Plant-Based",
  "Quick Meals",
  "Snacks",
  "Basics",
  "Budget",
];

type CookingSelection = { meal: Meal; trigger: HTMLButtonElement };

function DbPlanMeals({ planId, onCook }: { planId: string; onCook: (selection: CookingSelection) => void }) {
  const { user } = useAuth();
  const query = useQuery<Meal[]>({
    queryKey: ["/api/meal-plans", user?.id, planId, "meals"],
    queryFn: async ({ signal }) => {
      const res = await fetch(`/api/meal-plans/${encodeURIComponent(planId)}/meals`, { credentials: "include", signal });
      if (!res.ok) throw new Error("Failed to fetch meals");
      const meals: Meal[] = await res.json();
      if (!Array.isArray(meals)) throw new Error("Failed to read meals");
      return meals.filter(meal => meal?.userId === user?.id && meal.mealPlanId === planId);
    },
    enabled: Boolean(user),
    retry: false,
  });
  const meals = query.data ?? [];

  if (query.isPaused && !query.data) {
    return <p role="status" className="mt-3 border-t pt-3 text-sm">Reconnect to load the meals in this plan.</p>;
  }
  if (query.isError && !query.data) {
    return <div className="mt-3 space-y-2 border-t pt-3" role="status">
      <p className="text-sm">Couldn’t load meals for this plan.</p>
      <Button size="sm" variant="outline" className="min-h-11" onClick={() => void query.refetch()}>Retry meals</Button>
    </div>;
  }
  if (query.isPending) {
    return (
      <div className="mt-3 pt-3 border-t" role="status">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
          Loading meals...
        </div>
      </div>
    );
  }

  if (meals.length === 0) {
    return (
      <div className="mt-3 pt-3 border-t text-sm text-muted-foreground" role="status">
        No meals found in this plan.
      </div>
    );
  }

  const dayOrder = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday", "Other"];
  // Older imported plans may encode the day in the title.
  const mealsByDay: Record<string, Meal[]> = {};
  for (const meal of meals) {
    const firstWord = meal.title?.trim().split(/\s+/)[0]?.toLowerCase();
    const day = dayOrder.find(label => label.toLowerCase() === firstWord) ?? "Other";
    if (!mealsByDay[day]) mealsByDay[day] = [];
    mealsByDay[day].push(meal);
  }
  const sortedDays = Object.keys(mealsByDay).sort((a,b) => dayOrder.indexOf(a) - dayOrder.indexOf(b));

  return (
    <div className="mt-3 pt-3 border-t space-y-3">
      <h3 className="text-sm font-medium text-foreground">Meals in this plan</h3>
      {sortedDays.map(day => (
        <div key={day}>
          {day !== "Other" && <h4 className="mb-1.5 text-xs font-medium text-muted-foreground">{day}</h4>}
          <ul className="space-y-1.5">
            {mealsByDay[day].map(meal => {
              const title = meal.title.trim();
              const mealSlot = (day === "Other" ? title : title.slice(day.length).replace(/^\s*[-–—:]?\s*/, "")) || title;
              const foodItems = meal.notes
                ? meal.notes.replace(/Est\. macros:.*/i, "").trim()
                : "";
              return (
                <li key={meal.id} className="flex items-center gap-2.5 rounded-lg bg-background/65 px-3 py-2.5">
                  <Utensils className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="break-words text-sm font-medium text-foreground">{mealSlot}</p>
                      {meal.mealType && meal.mealType !== "other" && (
                        <Badge variant="outline" className="text-[9px] capitalize py-0">{meal.mealType}</Badge>
                      )}
                    </div>
                    {foodItems && (
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{foodItems}</p>
                    )}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="min-h-11 shrink-0 text-primary"
                    aria-label={`Cook ${meal.title}`}
                    onClick={(event) => onCook({ meal, trigger: event.currentTarget })}
                    data-testid={`button-cook-meal-${meal.id}`}
                  >
                    <ChefHat className="size-3.5" aria-hidden="true" />
                    Cook
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function useOwnedMealPlans(ownerId: string | undefined) {
  return useQuery<MealPlan[]>({
    queryKey: ["/api/meal-plans", ownerId],
    queryFn: async ({ signal }) => {
      const response = await fetch("/api/meal-plans", { credentials: "include", signal });
      if (!response.ok) throw new Error("Could not read meal plans");
      const plans: MealPlan[] = await response.json();
      if (!Array.isArray(plans)) throw new Error("Could not read meal plans");
      return plans.filter(plan => plan?.userId === ownerId);
    },
    enabled: Boolean(ownerId), staleTime: 30_000, retry: false,
  });
}

function cookingDraft(meal: Meal) {
  const savedRecipe = [
    meal.ingredients?.length ? `Saved ingredients: ${meal.ingredients.join(", ")}.` : "",
    meal.instructions?.length ? `Saved instructions: ${meal.instructions.join(" ")}` : "",
  ].filter(Boolean).join("\n");
  return `Help me cook “${meal.title}” step by step.${savedRecipe ? "\n" + savedRecipe.slice(0, 2500) : ""}`;
}

function MealDetails({ meal }: { meal: Meal }) {
  const notes = meal.notes?.replace(/Est\. macros:.*/i, "").trim();
  const macros = meal.notes?.match(/Est\. macros:.*/i)?.[0];
  const ingredients = meal.ingredients ?? [];
  const instructions = meal.instructions ?? [];
  if (!notes && !macros && !ingredients.length && !instructions.length) {
    return <p className="text-sm text-muted-foreground">This meal has no saved ingredients or instructions.</p>;
  }
  return (
    <div className="space-y-4">
      {notes && <section className="space-y-1" aria-label="Meal notes">
        <h3 className="text-sm font-medium">Meal notes</h3>
        <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{notes}</p>
      </section>}
      {ingredients.length > 0 && <section className="space-y-1" aria-label="Ingredients">
        <h3 className="text-sm font-medium">Ingredients</h3>
        <ul className="list-disc space-y-1 break-words pl-5 text-sm text-muted-foreground">
          {ingredients.map((item, index) => <li key={index}>{item}</li>)}
        </ul>
      </section>}
      {instructions.length > 0 && <section className="space-y-1" aria-label="Saved instructions">
        <h3 className="text-sm font-medium">Saved instructions</h3>
        <ol className="list-decimal space-y-1 break-words pl-5 text-sm text-muted-foreground">
          {instructions.map((step, index) => <li key={index}>{step}</li>)}
        </ol>
      </section>}
      {macros && <p className="break-words text-xs text-muted-foreground">{macros}</p>}
    </div>
  );
}

function CookingDialog({ selection, onClose, ownerId }: {
  selection: CookingSelection;
  onClose: () => void;
  ownerId: string;
}) {
  const { meal, trigger } = selection;
  const journey = useJourneyNavigation();
  const openingChat = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const mealDescription = [meal.mealType === "other" ? null : meal.mealType, meal.weekLabel].filter(Boolean).join(" · ");

  function askDW() {
    if (openingChat.current) return;
    openingChat.current = true;
    onClose();
    journey.open(homeChatIntentHref(ownerId, cookingDraft(meal)));
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-sm" onOpenAutoFocus={event => {
        event.preventDefault();
        heading.current?.focus({ preventScroll: true });
      }} onCloseAutoFocus={event => {
        event.preventDefault();
        if (!openingChat.current && trigger.isConnected) trigger.focus();
      }}>
        <DialogHeader className="pr-8 text-left">
          <DialogTitle ref={heading} tabIndex={-1} className="break-words leading-snug">{meal.title}</DialogTitle>
          <DialogDescription className="capitalize">{mealDescription || "Your saved meal"}</DialogDescription>
        </DialogHeader>
        <MealDetails meal={meal} />
        <Button type="button" className="min-h-11 whitespace-normal" onClick={askDW} data-testid="button-get-cooking-help">
          <Sparkles className="size-4" aria-hidden="true" />Get step-by-step help from DW
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function SavedMealStatus({ kind, href, ownerId, hasKnownSession, query }: {
  kind: "meal" | "meal plan";
  href: string;
  ownerId?: string;
  hasKnownSession: boolean;
  query: { isPaused: boolean; isError: boolean; isPending: boolean; refetch: () => unknown };
}) {
  const error = kind === "meal plan" ? "Couldn’t check your meal plans." : "Couldn’t load this meal.";
  const retry = kind === "meal plan" ? "Retry meal plans" : "Retry meal";
  return <div className="space-y-2" data-testid="saved-meal-plan-status">
    <p role="status" className="text-sm">{!hasKnownSession ? "Checking your session…"
      : !ownerId ? `Sign in to open a saved ${kind}.`
        : query.isPaused ? `Reconnect to open this ${kind}.`
          : query.isError ? error
            : query.isPending ? `Opening your ${kind}…` : `This ${kind} is unavailable.`}</p>
    {hasKnownSession && !ownerId && <Button asChild variant="outline" className="min-h-11">
      <JourneyLink href={"/login?" + new URLSearchParams({ returnTo: href })}>Sign in</JourneyLink>
    </Button>}
    {ownerId && query.isError && <Button type="button" variant="outline" className="min-h-11" onClick={() => void query.refetch()}>{retry}</Button>}
  </div>;
}

function SavedMealPlanView({ requestedPlan }: { requestedPlan: string }) {
  const { user, hasKnownSession } = useAuth();
  const ownerId = user?.id;
  const journey = useJourneyNavigation();
  const query = useOwnedMealPlans(ownerId);
  const plan = query.data?.find(plan => plan.userId === ownerId && plan.id === requestedPlan);
  const heading = useRef<HTMLHeadingElement>(null);
  const [selection, setSelection] = useState<CookingSelection | null>(null);
  const mealPlanHref = "/meal-prep?" + new URLSearchParams({ plan: requestedPlan });
  const backLabel = journey.origin?.split("?")[0] === "/command-center" ? "Back to Home" : "Go back";
  usePageMeta(plan?.title ?? "Saved meal plan", "Open a saved meal plan and its recipes.");
  useEffect(() => { if (plan?.id) heading.current?.focus(); }, [plan?.id]);

  return (
    <div className="w-full bg-background" data-testid="saved-meal-plan">
      <PageHeader title="Meal plan" backPath="/meal-prep" backLabel={backLabel} />
      <div className="mx-auto w-full max-w-2xl space-y-4 px-4 py-4">
        {plan && ownerId ? (
          <section aria-labelledby="saved-meal-plan-title" data-testid={`expanded-plan-${plan.id}`} className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 id="saved-meal-plan-title" ref={heading} tabIndex={-1} className="lake-editorial-title break-words text-2xl focus-visible:outline focus-visible:outline-2">{plan.title}</h2>
                {plan.summary && <p className="mt-1 whitespace-pre-line break-words text-sm text-muted-foreground">{plan.summary}</p>}
              </div>
              {plan.isActive && <Badge variant="outline" className="shrink-0">Active</Badge>}
            </div>
            <DbPlanMeals planId={plan.id} onCook={setSelection} />
          </section>
        ) : <SavedMealStatus kind="meal plan" href={mealPlanHref} ownerId={ownerId} hasKnownSession={hasKnownSession} query={query} />}
        <Button asChild variant="outline" className="min-h-11"><JourneyLink href="/meal-prep">Browse meal plans and recipes</JourneyLink></Button>
      </div>
      {selection && plan && ownerId && <CookingDialog ownerId={ownerId} selection={selection} onClose={() => setSelection(null)} />}
    </div>
  );
}

function SavedMealView({ selected }: { selected: string }) {
  const { user, hasKnownSession } = useAuth();
  const ownerId = user?.id;
  const journey = useJourneyNavigation();
  const heading = useRef<HTMLHeadingElement>(null);
  const openingChat = useRef(false);
  const query = useQuery<Meal | null>({
    queryKey: ["/api/meals", ownerId, selected],
    queryFn: async ({ signal }) => {
      if (!selected) return null;
      const response = await fetch(`/api/meals/${encodeURIComponent(selected)}`, { credentials: "include", signal });
      if ([401, 403, 404].includes(response.status)) return null;
      if (!response.ok) throw new Error("Could not read meal");
      const meal: Meal | null = await response.json();
      return meal?.id === selected && meal.userId === ownerId ? meal : null;
    },
    enabled: Boolean(ownerId), retry: false,
  });
  const meal = query.data;
  const href = "/meal-prep?" + new URLSearchParams({ selected });
  const backLabel = journey.origin?.split("?")[0] === "/calendar" ? "Back to Calendar" : "Go back";
  usePageMeta(meal?.title ?? "Saved meal", "Open a saved meal and its instructions.");
  useEffect(() => { if (meal?.id) heading.current?.focus(); }, [meal?.id]);

  function askDW() {
    if (!meal || !ownerId || openingChat.current) return;
    openingChat.current = true;
    journey.open(homeChatIntentHref(ownerId, cookingDraft(meal)));
  }

  return (
    <div className="w-full bg-background" data-testid="saved-meal">
      <PageHeader title="Saved meal" backPath="/meal-prep" backLabel={backLabel} />
      <div className="mx-auto w-full max-w-2xl space-y-4 px-4 py-4">
        {meal && ownerId ? (
          <section className="space-y-4 rounded-xl border border-border bg-card p-4" aria-labelledby="saved-meal-title">
            <h2 id="saved-meal-title" ref={heading} tabIndex={-1} className="lake-editorial-title break-words text-2xl focus-visible:outline focus-visible:outline-2">{meal.title}</h2>
            <MealDetails meal={meal} />
            <div className="flex flex-wrap gap-2">
              <Button type="button" className="min-h-11 whitespace-normal" onClick={askDW} data-testid="button-get-cooking-help">Get step-by-step help from DW</Button>
              {meal.mealPlanId && <Button asChild variant="outline" className="min-h-11">
                <JourneyLink href={"/meal-prep?" + new URLSearchParams({ plan: meal.mealPlanId })}>Open meal plan</JourneyLink>
              </Button>}
            </div>
          </section>
        ) : <SavedMealStatus kind="meal" href={href} ownerId={ownerId} hasKnownSession={hasKnownSession} query={query} />}
        <Button asChild variant="outline" className="min-h-11"><JourneyLink href="/meal-prep">Browse meal plans and recipes</JourneyLink></Button>
      </div>
    </div>
  );
}

export default function MealPrepPage() {
  const params = new URLSearchParams(useSearch());
  const selected = params.get("selected");
  if (selected !== null) return <SavedMealView key={selected} selected={selected} />;
  const requestedPlan = params.get("plan");
  return requestedPlan !== null ? <SavedMealPlanView key={requestedPlan} requestedPlan={requestedPlan} /> : <MealLibraryPage />;
}

function MealLibraryPage() {
  const { user } = useAuth();
  const ownerId = user?.id;
  const {
    getMealPrepPreferences,
    saveMealPrepPreferences,
    getAllExcludedIngredients,
    getSavedRecipes,
    saveRecipe,
    getActiveGroceryList,
    createGroceryList,
    addItemToGroceryList,
    toggleGroceryItemChecked,
    toggleGroceryItemPantry,
    removeGroceryItem,
    addRecipeIngredientsToGroceryList
  } = mealStorage(ownerId);
  const journey = useJourneyNavigation();
  usePageMeta("Nutrition", "Plan meals, track nutrition, and discover healthy recipes.");
  const [, setLocation] = useLocation();
  const searchParams = useSearch();
  const mealPageParams = new URLSearchParams(searchParams);
  const urlCategory = mealPageParams.get("category");
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [prefs, setPrefs] = useState<MealPrepPreferences | null>(getMealPrepPreferences());
  const [savedMeals, setSavedMeals] = useState<SavedRoutine[]>(getSavedRoutinesByType("meal_plan", user?.id));
  const [ingredientSearch, setIngredientSearch] = useState("");
  const [selectedIngredient, setSelectedIngredient] = useState<IngredientAlternative | null>(null);
  const [filterType, setFilterType] = useState<"all" | "homemade" | "store">("all");
  const [expandedPlan, setExpandedPlan] = useState<number | null>(null);
  const [expandedDbPlan, setExpandedDbPlan] = useState<string | null>(null);
  const [expandedMeal, setExpandedMeal] = useState<string | null>(null);
  const [cookingMeal, setCookingMeal] = useState<CookingSelection | null>(null);
  const [videoCategory, setVideoCategory] = useState("All");
  const [expandedVideo, setExpandedVideo] = useState<string | null>(null);
  const [savedVideos, setSavedVideos] = useState<string[]>(() => {
    const saved = localStorage.getItem(ownerId?"dw_saved_videos:owner:"+encodeURIComponent(ownerId):"dw_saved_videos");
    return saved ? JSON.parse(saved) : [];
  });
  const [suggestMealsOpen, setSuggestMealsOpen] = useState(false);
  const [suggestStep, setSuggestStep] = useState<"energy" | "mealType" | "results">("energy");
  const [suggestEnergy, setSuggestEnergy] = useState<"low" | "medium" | "high" | null>(null);
  const [suggestMealType, setSuggestMealType] = useState<MealType>("any");
  const [selectedSuggestionId, setSelectedSuggestionId] = useState<string | null>(null);
  const [addItem, setAddItem] = useState<AddToSheetItem | null>(null);
  const [aiPickSelectedId, setAiPickSelectedId] = useState<string | null>(null);
  // Wave 6A filters
  const [dietFilter, setDietFilter] = useState<DietFilter>("any");
  const [prepTimeFilter, setPrepTimeFilter] = useState<PrepTimeFilter>("any");
  const [focusFilter, setFocusFilter] = useState<FocusFilter>("any");
  const selectedNutritionCategory=urlCategory;
  const setSelectedNutritionCategory=(category:string|null)=>{
    if(category) mealPageParams.set("category",category);
    else mealPageParams.delete("category");
    journey.replace("/meal-prep"+(mealPageParams.size?"?"+mealPageParams:""));
  };

  // DB meal plans from life system import
  const ownedPlans = useOwnedMealPlans(ownerId);
  const dbMealPlans = ownedPlans.data?.filter(plan => plan.userId === ownerId) ?? [];
  
  const energyContext = getCurrentEnergyContext(ownerId);
  const currentEnergy = energyContext?.energy || "medium";
  const nutritionAIPicks = NUTRITION_AI_PICKS[currentEnergy];
  
  const { 
    horizon: planningHorizon, 
    showScopeDialog, 
    PlanningScopeDialogProps 
  } = usePlanningScope("meals");

  const [rotationIndex, setRotationIndex] = useState(() => getRotationIndex("meals"));

  const rotateMeals = () => {
    const mood = ownerId ? null : getSoftOnboardingMood();
    const rotation = rotateContent("meals", "", mood || undefined);
    setRotationIndex(rotation.currentIndex);
    toast({
      title: "Content Shifted",
      description: "Notice the new options tailored to your energy.",
    });
  };

  const [pendingMeal, setPendingMeal] = useState<{ name: string; mealType: string; prepTime: number } | null>(null);
  const [resourceDialogOpen, setResourceDialogOpen] = useState(false);
  const [documentImportOpen, setDocumentImportOpen] = useState(false);
  const { getUserResourcesByType, deleteUserResource } = resourceStorage(ownerId);
  const [userResources, setUserResources] = useState<UserResource[]>(getUserResourcesByType("meal_plan"));
  const [aiIngredientSuggestion, setAiIngredientSuggestion] = useState<string | null>(null);
  const ingredientRequestId = useRef(0);
  
  const [savedRecipes, setSavedRecipes] = useState<SavedRecipe[]>(getSavedRecipes());
  const [groceryList, setGroceryList] = useState<GroceryList | null>(getActiveGroceryList());
  const [quickAddItem, setQuickAddItem] = useState("");
  const [recipeBoxOpen, setRecipeBoxOpen] = useState(false);
  const [recipeSearchQuery, setRecipeSearchQuery] = useState("");
  const [substituteDialogOpen, setSubstituteDialogOpen] = useState(false);
  const [substituteIngredient, setSubstituteIngredient] = useState("");
  const [substituteContext, setSubstituteContext] = useState<string | undefined>(undefined);
  
  const { toast } = useToast();

  // AI-powered ingredient suggestion when search has no results
  const ingredientAiMutation = useMutation({
    mutationKey: ["ai-ingredient-swap"],
    mutationFn: async (query: string) => {
      const requestId = ++ingredientRequestId.current;
      const restrictions = prefs?.restrictions?.join(", ") || "none specified";
      const response = await apiRequest("POST", "/api/chat/smart", {
        message: `The user is looking for ingredient substitutions for "${query}". Their dietary restrictions are: ${restrictions}.

Provide 2-3 helpful alternatives in a calm, supportive tone. Format as a brief list. Max 60 words total. Don't say "you should" - use "notice" or "try" instead.`,
        conversationHistory: [],
      });
      const data = await response.json();
      return { ...data, requestId };
    },
    onMutate: () => {
      setAiIngredientSuggestion(null);
    },
    onSuccess: (data) => {
      if (data.requestId === ingredientRequestId.current) {
        setAiIngredientSuggestion(data.response);
      }
    },
    onError: () => {
      setAiIngredientSuggestion(null);
      toast({
        title: "Could not get suggestions",
        description: "We can try again in a moment.",
        variant: "destructive",
      });
    },
  });
  const bodyProfile = getBodyProfile(ownerId);
  const signals = getDimensionSignals(ownerId);
  const hasPreferences = prefs?.dietaryStyle != null;
  const isBudgetConscious = signals.costTier === "frugal" || signals.costTier === "moderate";

  const promptAddMealToCalendar = (
    mealName: string,
    mealType: string,
    prepTime: number,
    extras?: {
      ingredients?: string[];
      instructions?: string[];
      tags?: string[];
      nutrition?: { calories?: number; protein?: number; carbs?: number; fat?: number; fiber?: number };
      planTitle?: string;
      description?: string;
    },
  ) => {
    setPendingMeal({ name: mealName, mealType, prepTime });
    setAddItem({
      title: mealName,
      type: "meal",
      duration: prepTime,
      description: extras?.description ?? `${prepTime} min prep time`,
      metadata: {
        ingredients: extras?.ingredients,
        instructions: extras?.instructions,
        prepTime,
        tags: extras?.tags,
        nutrition: extras?.nutrition,
        planTitle: extras?.planTitle,
      },
    });
  };

  const getMealSuggestions = () => {
    let allMeals: {
      id: string;
      name: string;
      prepTime: number;
      planTitle: string;
      ingredients: string[];
      instructions: string[];
      nutrition: { calories: number; protein: number; carbs: number; fat: number };
      tags: string[];
    }[] = [];
    
    SAMPLE_MEAL_PLANS.forEach(plan => {
      plan.meals.forEach(meal => {
        allMeals.push({
          id: `${plan.title}-${meal.name}`.replace(/\s+/g, '-').toLowerCase(),
          name: meal.name,
          prepTime: meal.prepTime,
          planTitle: plan.title,
          ingredients: meal.ingredients,
          instructions: meal.instructions,
          nutrition: meal.nutrition,
          tags: plan.tags,
        });
      });
    });
    
    if (suggestEnergy === "low") {
      allMeals = allMeals.filter(m => m.prepTime <= 10);
    } else if (suggestEnergy === "medium") {
      allMeals = allMeals.filter(m => m.prepTime <= 20);
    }
    
    return allMeals.slice(0, 3);
  };

  const getRelevantAlternatives = (alt: IngredientAlternative) => {
    let alternatives = alt.alternatives;
    if (filterType !== "all") {
      alternatives = alternatives.filter(a => a.type === filterType);
    }
    if (prefs?.restrictions && prefs.restrictions.length > 0) {
      alternatives = alternatives.filter(a => 
        prefs.restrictions.some(r => a.forRestrictions.includes(r))
      );
    }
    return alternatives.length > 0 ? alternatives : alt.alternatives.filter(a => filterType === "all" || a.type === filterType);
  };

  const filteredIngredients = ingredientSearch 
    ? INGREDIENT_ALTERNATIVES.filter(i => 
        i.original.toLowerCase().includes(ingredientSearch.toLowerCase())
      )
    : INGREDIENT_ALTERNATIVES;

  const handleSavePreferences = (newPrefs: MealPrepPreferences) => {
    saveMealPrepPreferences(newPrefs);
    setPrefs(newPrefs);
    setPrefsOpen(false);
  };

  const handleAIPickSelect = (pick: NutritionAIPick) => {
    if (aiPickSelectedId === pick.id) {
      setAiPickSelectedId(null);
    } else {
      setAiPickSelectedId(pick.id);
    }
  };

  const handleSaveAIPick = () => {
    const selectedPick = nutritionAIPicks.find(p => p.id === aiPickSelectedId);
    if (!selectedPick) return;
    setAddItem({
      title: selectedPick.title,
      type: "meal",
      duration: selectedPick.duration,
      description: selectedPick.why,
      metadata: {
        prepTime: selectedPick.duration,
        tags: [selectedPick.tag, "ai-pick"],
        aiPickTag: selectedPick.tag,
        whySuggested: selectedPick.why,
        ingredients: selectedPick.ingredients,
        instructions: selectedPick.instructions,
        nutrition: selectedPick.nutrition,
      },
    });
    setAiPickSelectedId(null);
  };

  const handleSaveMealPlan = (plan: typeof SAMPLE_MEAL_PLANS[0]) => {
    const saved = saveRoutine({
      type: "meal_plan",
      title: plan.title,
      description: plan.description,
      data: { meals: plan.meals },
      tags: plan.tags,
    }, user?.id);
    setSavedMeals([saved, ...savedMeals]);
    toast({
      title: "Saved.",
      description: `"${plan.title}" added. Notice how meal planning supports your energy throughout the day.`,
    });
  };

  const handleSaveMealAsRecipe = (meal: { name: string; prepTime: number; ingredients: string[] }, planTitle: string) => {
    const newRecipe = saveRecipe({
      title: meal.name,
      description: `From ${planTitle}`,
      source: planTitle,
      sourceUrl: null,
      servings: 2,
      prepTime: meal.prepTime,
      cookTime: 0,
      ingredients: meal.ingredients.map(ing => ({
        name: ing,
        amount: "1",
        unit: "",
        category: "Other",
      })),
      instructions: [],
      tags: [],
      dietaryTags: [],
      notes: "",
      isFavorite: false,
    });
    setSavedRecipes([newRecipe, ...savedRecipes]);
    toast({
      title: "Recipe saved",
      description: `"${meal.name}" added to your Recipe Box.`,
    });
  };

  const isRecipeSaved = (mealName: string) => {
    return savedRecipes.some(r => r.title === mealName);
  };

  const isMealPlanSaved = (planTitle: string) => {
    return savedMeals.some(s => s.title === planTitle);
  };

  // Wave 6A: Filter meal plans based on selected filters
  const filteredMealPlans = SAMPLE_MEAL_PLANS.filter(plan => {
    // Diet filter
    if (dietFilter !== "any") {
      const isDietMatch = 
        (dietFilter === "vegan" && plan.tags.includes("plant-based")) ||
        (dietFilter === "vegetarian" && (plan.tags.includes("plant-based") || plan.tags.includes("vegetarian"))) ||
        (dietFilter === "gluten-free" && plan.tags.includes("gluten-free"));
      if (!isDietMatch) return false;
    }
    
    // Prep time filter (based on average meal prep time)
    const avgPrepTime = plan.meals.reduce((sum, m) => sum + m.prepTime, 0) / plan.meals.length;
    if (prepTimeFilter !== "any") {
      if (prepTimeFilter === "quick" && avgPrepTime > 10) return false;
      if (prepTimeFilter === "medium" && avgPrepTime > 20) return false;
      // "longer" shows all
    }
    
    // Focus filter
    if (focusFilter !== "any") {
      const isFocusMatch = 
        (focusFilter === "high-protein" && plan.tags.includes("high-protein")) ||
        (focusFilter === "balanced" && plan.tags.includes("balanced")) ||
        (focusFilter === "light" && (plan.tags.includes("quick") || plan.tags.includes("minimal-prep")));
      if (!isFocusMatch) return false;
    }
    
    return true;
  });

  const getPersonalizedRecommendation = () => {
    if (!prefs?.dietaryStyle && !bodyProfile?.bodyGoal && !isBudgetConscious) return null;
    
    if (isBudgetConscious) {
      return SAMPLE_MEAL_PLANS.find(p => p.tags.includes("budget-friendly"));
    }
    if (prefs?.dietaryStyle === "vegan" || prefs?.dietaryStyle === "vegetarian") {
      return SAMPLE_MEAL_PLANS.find(p => p.tags.includes("plant-based"));
    }
    if (bodyProfile?.bodyGoal === "build_muscle" || bodyProfile?.bodyGoal === "tone") {
      return SAMPLE_MEAL_PLANS.find(p => p.tags.includes("high-protein"));
    }
    return SAMPLE_MEAL_PLANS[0];
  };

  const recommendedPlan = getPersonalizedRecommendation();

  const toggleSaveVideo = (videoId: string) => {
    const newSaved = savedVideos.includes(videoId)
      ? savedVideos.filter(id => id !== videoId)
      : [...savedVideos, videoId];
    setSavedVideos(newSaved);
    localStorage.setItem(ownerId?"dw_saved_videos:owner:"+encodeURIComponent(ownerId):"dw_saved_videos", JSON.stringify(newSaved));
  };

  const handleQuickAddGroceryItem = () => {
    if (!quickAddItem.trim()) return;
    
    let list = groceryList;
    if (!list) {
      list = createGroceryList("Shopping List");
    }
    
    addItemToGroceryList(list.id, {
      name: quickAddItem.trim(),
      amount: "1",
      unit: "",
      category: "Other",
      isChecked: false,
      isInPantry: false,
      sourceRecipeIds: [],
      sourceMealPlanIds: [],
      notes: "",
    });
    
    setGroceryList(getActiveGroceryList());
    setQuickAddItem("");
    toast({ title: "Added to list", description: `"${quickAddItem}" added to your grocery list.` });
  };

  const handleToggleGroceryCheck = (itemId: string) => {
    if (!groceryList) return;
    toggleGroceryItemChecked(groceryList.id, itemId);
    setGroceryList(getActiveGroceryList());
  };

  const handleTogglePantry = (itemId: string) => {
    if (!groceryList) return;
    toggleGroceryItemPantry(groceryList.id, itemId);
    setGroceryList(getActiveGroceryList());
  };

  const handleRemoveGroceryItem = (itemId: string) => {
    if (!groceryList) return;
    removeGroceryItem(groceryList.id, itemId);
    setGroceryList(getActiveGroceryList());
    toast({ title: "Removed", description: "Item removed from your list." });
  };

  const handleAddMealPlanToGrocery = (plan: typeof SAMPLE_MEAL_PLANS[0]) => {
    let list = groceryList;
    if (!list) {
      list = createGroceryList("Shopping List");
    }
    
    for (const meal of plan.meals) {
      for (const ing of meal.ingredients) {
        addItemToGroceryList(list.id, {
          name: ing,
          amount: "1",
          unit: "",
          category: "Other",
          isChecked: false,
          isInPantry: false,
          sourceRecipeIds: [],
          sourceMealPlanIds: [plan.title],
          notes: `From ${meal.name}`,
        });
      }
    }
    
    setGroceryList(getActiveGroceryList());
    toast({ 
      title: "Added to grocery list", 
      description: `Ingredients from "${plan.title}" added to your list.` 
    });
  };

  const groceryItemsByCategory = groceryList?.items.reduce((acc, item) => {
    const cat = item.category || "Other";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(item);
    return acc;
  }, {} as Record<string, GroceryItem[]>) || {};

  const uncheckedCount = groceryList?.items.filter(i => !i.isChecked && !i.isInPantry).length || 0;
  const checkedCount = groceryList?.items.filter(i => i.isChecked).length || 0;
  const pantryCount = groceryList?.items.filter(i => i.isInPantry).length || 0;

  // Build proactive suggestion pool — rotates based on context
  const hour = new Date().getHours();
  const proactiveSuggestions = [
    ...(dbMealPlans.length > 0 ? [{
      icon: Sparkles,
      color: "text-violet-500",
      bg: "bg-violet-500/10",
      title: "Ready to set body goals?",
      body: "You have a full life system — DW can help you build goals around your body, energy, and nutrition.",
      action: "Talk about it",
      draft: "Help me plan body goals based on my life system.",
    }] : []),
    {
      icon: Wand2,
      color: "text-emerald-500",
      bg: "bg-emerald-500/10",
      title: "Bored with your meals?",
      body: "Tell DW what you're feeling like and get fresh meal ideas that match your energy and macros.",
      action: "Get ideas",
      draft: "Suggest fresh meal ideas based on my life system.",
    },
    {
      icon: Zap,
      color: "text-orange-500",
      bg: "bg-orange-500/10",
      title: hour >= 16 ? "Evening workout swap?" : "Quick workout idea?",
      body: hour >= 16
        ? "Not feeling your planned workout? DW can suggest a shorter session that still hits your goals."
        : "Want to work in some movement today? Get a quick workout suggestion.",
      action: "Show me",
      path: "/workout",
    },
  ].filter(Boolean);
  const proactiveIdx = Math.floor(Date.now() / (1000 * 60 * 60 * 8)) % proactiveSuggestions.length;
  const visibleSuggestions = [
    proactiveSuggestions[proactiveIdx],
    proactiveSuggestions[(proactiveIdx + 1) % proactiveSuggestions.length],
  ];

  return (
    <div className="flex flex-col h-full bg-background">
      <PageHeader title="Meal Plans" />
      <nav className="dw-nearby" aria-label="Meal tools">
        <JourneyLink href="/shopping-list?scope=device">Grocery builder list</JourneyLink>
        {user && <JourneyLink href="/shopping-list">Account shopping lists</JourneyLink>}
        <JourneyLink href="/wellness/kitchen">Check my kitchen</JourneyLink>
      </nav>
      <TogetherButton kind="cook"/>

      {/* DW opening line */}
      <p className="text-sm text-muted-foreground mx-auto px-5 pt-3 pb-1" data-testid="text-dw-line-meal-prep">
        {dbMealPlans.length > 0
          ? `${dbMealPlans.length} meal plan${dbMealPlans.length !== 1 ? "s" : ""} ready — good nourishment starts here.`
          : "Choose a recipe or add ingredients in Grocery Builder."}
      </p>

      {cookingMeal && ownerId && <CookingDialog ownerId={ownerId} selection={cookingMeal} onClose={() => setCookingMeal(null)} />}
      
      <div className="flex-1 overflow-auto">
        <div className="p-4 max-w-2xl mx-auto space-y-6 pb-24">
          {/* ── MY PLANS — top of page, always visible if imported plans exist ── */}
          {dbMealPlans.length > 0 && (
            <section data-testid="section-my-plans-top">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-emerald-500/10 rounded-lg">
                    <Sparkles className="h-4 w-4 text-emerald-500" />
                  </div>
                  <h2 className="font-semibold text-foreground">My Plans</h2>
                  <Badge variant="secondary" className="text-xs">{dbMealPlans.length} imported</Badge>
                </div>
              </div>
              {/* Horizontal scroll of plan chips */}
              <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1" style={{ scrollbarWidth: "none" }}>
                {dbMealPlans.map(plan => (
                  <button
                    key={plan.id}
                    onClick={() => setExpandedDbPlan(expandedDbPlan === plan.id ? null : plan.id)}
                    className={`flex-shrink-0 flex min-h-11 items-center gap-2 px-3 py-2 rounded-xl border text-sm font-medium transition-all active:scale-95 ${
                      expandedDbPlan === plan.id
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                        : "bg-card border-border text-foreground"
                    }`}
                    data-testid={`chip-plan-${plan.id}`}
                    aria-expanded={expandedDbPlan === plan.id}
                  >
                    <Utensils className="w-3.5 h-3.5 opacity-60" />
                    <span className="max-w-[120px] truncate">{plan.title}</span>
                    {plan.isActive && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />}
                  </button>
                ))}
              </div>

              {/* Expanded plan — show inline below chips */}
              {expandedDbPlan && (() => {
                const plan = dbMealPlans.find(p => p.id === expandedDbPlan);
                if (!plan) return null;
                return (
                  <div className="mt-3 border rounded-xl overflow-hidden" data-testid={`expanded-plan-${plan.id}`}>
                    <div className="px-4 py-3 bg-muted/30 flex items-center justify-between">
                      <div>
                        <h3 className="font-medium text-foreground">{plan.title}</h3>
                        {plan.summary && <p className="text-xs text-muted-foreground mt-0.5">{plan.summary}</p>}
                      </div>
                      {plan.isActive && <Badge variant="default" className="text-xs shrink-0">Active</Badge>}
                    </div>
                    <div className="px-4">
                      <DbPlanMeals planId={plan.id} onCook={setCookingMeal} />
                    </div>
                  </div>
                );
              })()}
            </section>
          )}

          {/* ── PROACTIVE SUGGESTIONS — contextual, rotating ── */}
          <details data-testid="section-proactive-suggestions"><summary className="py-3 cursor-pointer">More ideas from DW</summary>
            <div className="flex gap-3 overflow-x-auto pb-1 -mx-1 px-1" style={{ scrollbarWidth: "none" }}>
              {visibleSuggestions.map((s, i) => {
                const SIcon = s!.icon;
                return (
                  <button
                    key={i}
                    onClick={() => {
                      if (s?.draft) journey.open(homeChatIntentHref(ownerId, s.draft));
                      else if (s?.path) journey.open(s.path);
                    }}
                    className="flex-shrink-0 w-[min(240px,88%)] text-left bg-card border border-border rounded-2xl p-4 space-y-2 active:scale-[0.97] transition-transform"
                    data-testid={`proactive-suggestion-${i}`}
                  >
                    <div className={`w-8 h-8 rounded-xl ${s!.bg} flex items-center justify-center`}>
                      <SIcon className={`w-4 h-4 ${s!.color}`} />
                    </div>
                    <p className="text-sm font-semibold text-foreground leading-snug">{s!.title}</p>
                    <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">{s!.body}</p>
                    <p className={`text-xs font-medium ${s!.color} flex items-center gap-1`}>
                      {s!.action} <ChevronRight className="w-3 h-3" />
                    </p>
                  </button>
                );
              })}
            </div>
          </details>

          {/* Planning Horizon & Energy Shift */}
          <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-primary/5 p-4 rounded-xl border border-primary/10">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Calendar className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="text-sm font-medium text-foreground">Planning Horizon: {planningHorizon === "today" ? "Just Today" : planningHorizon === "week" ? "This Week" : "This Month"}</h2>
                <p className="text-xs text-muted-foreground">Adjusting your focus helps reduce cognitive load.</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="h-8 text-xs" onClick={rotateMeals} data-testid="button-rotate-meals">
                <Sparkles className="h-3 w-3 mr-1.5" />
                Shift Energy
              </Button>
              <Button size="sm" className="h-8 text-xs" onClick={showScopeDialog} data-testid="button-change-horizon">
                Change Horizon
              </Button>
            </div>
          </section>

          {isBudgetConscious && (
          <Card className="bg-emerald-500/5 border-emerald-500/20">
            <CardContent className="p-4 flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="font-medium text-sm text-foreground mb-1">Budget-conscious mode active</h4>
                <p className="text-sm text-muted-foreground">
                  We're prioritizing affordable, pantry-friendly meal options for you.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="plans" className="w-full">
          <TabsList className="w-full grid grid-cols-3">
            <TabsTrigger value="plans" data-testid="tab-meal-plans">
              <Utensils className="w-4 h-4 mr-2" />
              Recipes
            </TabsTrigger>
            <TabsTrigger value="videos" data-testid="tab-videos">
              <Video className="w-4 h-4 mr-2" />
              Videos
            </TabsTrigger>
            <TabsTrigger value="swap" data-testid="tab-ingredient-swap">
              <ArrowRightLeft className="w-4 h-4 mr-2" />
              Swap
            </TabsTrigger>
          </TabsList>

          <TabsContent value="plans" className="mt-4 space-y-6">
            {/* AI-Powered Recipe Search */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-semibold text-sm text-foreground">Find Recipes</h2>
                <Badge variant="outline" className="text-xs">
                  <Sparkles className="w-3 h-3 mr-1" />
                  AI-Powered
                </Badge>
              </div>
              <div className="flex gap-2">
                <BannedIngredientsButton />
              </div>
              <InAppSearch 
                category="meals"
                placeholder="Search recipes (chicken, pasta, salad...)"
                excludedIngredients={getAllExcludedIngredients()}
                includeSubstitutes={true}
                onResultSave={(result: SearchResult) => {
                  const now = Date.now();
                  const recipe: Omit<SavedRecipe, 'id' | 'createdAt' | 'updatedAt'> = {
                    title: result.title,
                    description: result.description,
                    source: "AI Generated",
                    sourceUrl: null,
                    servings: 2,
                    prepTime: parseInt(result.duration?.replace(/\D/g, '') || '0') || 15,
                    cookTime: 0,
                    ingredients: (result.details || []).map(d => ({ name: d, amount: "", unit: "", category: "other" })),
                    ingredientSubstitutes: result.substitutes ? Object.entries(result.substitutes).map(([original, alternatives]) => ({
                      original,
                      alternatives: alternatives
                    })) : undefined,
                    instructions: [],
                    tags: result.tags,
                    dietaryTags: [],
                    notes: "",
                    isFavorite: false
                  };
                  saveRecipe(recipe);
                  setSavedRecipes(getSavedRecipes());
                  toast({ title: "Recipe saved", description: `${result.title} added to your recipes` });
                }}
              />
            </section>

            {/* Cook Session entry point */}
            <section>
              <Card
                className="bg-amber-500/5 border-amber-500/20 cursor-pointer hover-elevate"
                onClick={() => setLocation("/cook-session")}
                data-testid="card-cook-session-cta"
              >
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="p-2 bg-amber-500/10 rounded-lg shrink-0">
                    <ChefHat className="h-5 w-5 text-amber-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-sm text-foreground">Ready to cook?</h4>
                    <p className="text-xs text-muted-foreground">Step-by-step guidance with timers &amp; substitutions</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                </CardContent>
              </Card>
            </section>

            {/* Wave 6A: Category Thumbnails */}
            <section className="space-y-3">
              <h2 className="font-display font-semibold text-sm text-foreground">Browse by Category</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { id: "meal-plans", label: "Meal Plans", icon: Calendar, color: "text-emerald-500", bgColor: "bg-emerald-500/10" },
                  { id: "meal-prep", label: "Meal Prep Ideas", icon: ChefHat, color: "text-amber-500", bgColor: "bg-amber-500/10" },
                  { id: "alternatives", label: "Ingredient Alternatives", icon: ArrowRightLeft, color: "text-blue-500", bgColor: "bg-blue-500/10" },
                  { id: "grocery", label: "Grocery Builder", icon: ShoppingBag, color: "text-purple-500", bgColor: "bg-purple-500/10" },
                ].map((cat) => {
                  const Icon = cat.icon;
                  const isSelected = selectedNutritionCategory === cat.id;
                  return (
                    <Card
                      key={cat.id}
                      className={`cursor-pointer transition-all ${
                        isSelected 
                          ? "ring-2 ring-primary bg-primary/5" 
                          : "hover-elevate"
                      }`}
                      onClick={() => setSelectedNutritionCategory(isSelected ? null : cat.id)}
                      tabIndex={0} role="button" aria-pressed={isSelected}
                      onKeyDown={event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();setSelectedNutritionCategory(isSelected?null:cat.id);}}}
                      data-testid={`card-nutrition-category-${cat.id}`}
                    >
                      <CardContent className="p-4 flex flex-col items-center text-center gap-2">
                        <div className={`w-12 h-12 rounded-lg ${cat.bgColor} flex items-center justify-center`}>
                          <Icon className={`h-6 w-6 ${cat.color}`} />
                        </div>
                        <span className="text-sm font-medium text-foreground">{cat.label}</span>
                        {isSelected && (
                          <Badge variant="default" className="text-xs">Selected</Badge>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </section>

            {/* Wave 6A: Filters */}
            <section className="space-y-3">
              <h3 className="text-xs font-medium text-muted-foreground">Filters</h3>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Leaf className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <span className="text-xs text-muted-foreground flex-shrink-0">Diet:</span>
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {(["any", "vegan", "vegetarian", "gluten-free"] as DietFilter[]).map((d) => (
                      <Button
                        key={d}
                        variant={dietFilter === d ? "default" : "outline"}
                        size="sm"
                        className="flex-shrink-0"
                        onClick={() => setDietFilter(d)}
                        data-testid={`button-diet-${d}`}
                      >
                        {d === "any" ? "Any" : d.charAt(0).toUpperCase() + d.slice(1)}
                      </Button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <span className="text-xs text-muted-foreground flex-shrink-0">Time:</span>
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {(["any", "quick", "medium", "longer"] as PrepTimeFilter[]).map((t) => (
                      <Button
                        key={t}
                        variant={prepTimeFilter === t ? "default" : "outline"}
                        size="sm"
                        className="flex-shrink-0"
                        onClick={() => setPrepTimeFilter(t)}
                        data-testid={`button-prep-time-${t}`}
                      >
                        {t === "any" ? "Any" : t === "quick" ? "Quick" : t === "medium" ? "Medium" : "Longer"}
                      </Button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <span className="text-xs text-muted-foreground flex-shrink-0">Focus:</span>
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {(["any", "high-protein", "balanced", "light"] as FocusFilter[]).map((f) => (
                      <Button
                        key={f}
                        variant={focusFilter === f ? "default" : "outline"}
                        size="sm"
                        className="flex-shrink-0"
                        onClick={() => setFocusFilter(f)}
                        data-testid={`button-focus-${f}`}
                      >
                        {f === "any" ? "Any" : f === "high-protein" ? "High-Protein" : f === "balanced" ? "Balanced" : "Light"}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Grocery Builder Section - Shows when category selected */}
            {selectedNutritionCategory === "grocery" && (
              <section className="space-y-4" data-testid="section-grocery-builder">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-purple-500/10 rounded-lg">
                      <ShoppingBag className="h-4 w-4 text-purple-500" />
                    </div>
                    <h2 className="font-semibold text-foreground">Grocery Builder</h2>
                  </div>
                  {groceryList && groceryList.items.length > 0 && (
                    <Badge variant="secondary" className="text-xs">
                      {uncheckedCount} to buy
                    </Badge>
                  )}
                </div>
                
                <Card>
                  <CardContent className="p-4 space-y-4">
                    <div className="flex gap-2">
                      <Input
                        placeholder="Quick add item..."
                        value={quickAddItem}
                        onChange={(e) => setQuickAddItem(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleQuickAddGroceryItem()}
                        className="flex-1"
                        aria-label="Add a grocery" data-testid="input-quick-add-grocery"
                      />
                      <Button onClick={handleQuickAddGroceryItem} size="icon" aria-label="Add to grocery list" data-testid="button-add-grocery-item">
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                    
                    {savedMeals.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground">Add from saved plans:</p>
                        <div className="flex flex-wrap gap-2">
                          {savedMeals.slice(0, 3).map((meal) => (
                            <Button
                              key={meal.id}
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const plan = SAMPLE_MEAL_PLANS.find(p => p.title === meal.title);
                                if (plan) handleAddMealPlanToGrocery(plan);
                              }}
                              data-testid={`button-add-plan-${meal.id}`}
                            >
                              <Plus className="h-3 w-3 mr-1" />
                              {meal.title.substring(0, 20)}{meal.title.length > 20 ? "..." : ""}
                            </Button>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {(!groceryList || groceryList.items.length === 0) ? (
                      <div className="text-center py-6 text-muted-foreground">
                        <ShoppingBag className="h-8 w-8 mx-auto mb-2 opacity-50" />
                        <p className="text-sm">Your grocery list is empty.</p>
                        <p className="text-xs mt-1">Add items above or generate from meal plans.</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {uncheckedCount > 0 && (
                          <div className="space-y-3">
                            <h4 className="text-xs font-medium text-muted-foreground flex items-center gap-2">
                              To Buy ({uncheckedCount})
                            </h4>
                            {(() => {
                              const toBuyItems = groceryList.items.filter(i => !i.isChecked && !i.isInPantry);
                              const grouped: Record<string, typeof toBuyItems> = {};
                              toBuyItems.forEach(item => {
                                const cat = item.category || "other";
                                if (!grouped[cat]) grouped[cat] = [];
                                grouped[cat].push(item);
                              });
                              const categoryOrder = ["produce", "protein", "dairy", "grains", "frozen", "pantry", "snacks", "beverages", "general", "other"];
                              const sortedCats = Object.keys(grouped).sort((a, b) => {
                                const ai = categoryOrder.indexOf(a);
                                const bi = categoryOrder.indexOf(b);
                                return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
                              });
                              const catEmoji: Record<string, string> = {
                                produce: "🥦", protein: "🥩", dairy: "🧀", grains: "🌾",
                                frozen: "🧊", pantry: "🫙", snacks: "🍎", beverages: "🥤",
                                general: "🛒", other: "📦",
                              };
                              return sortedCats.map(cat => (
                                <div key={cat} className="space-y-1">
                                  {sortedCats.length > 1 && (
                                    <p className="text-xs text-muted-foreground/70 capitalize font-medium ml-1">
                                      {catEmoji[cat] ?? "📦"} {cat === "general" ? "Other" : cat}
                                    </p>
                                  )}
                                  {grouped[cat].map((item) => (
                                    <div
                                      key={item.id}
                                      className="flex items-center gap-2 p-2 rounded-lg bg-muted/50 hover-elevate group"
                                    >
                                      <button
                                        onClick={() => handleToggleGroceryCheck(item.id)}
                                        className="w-5 h-5 rounded border-2 border-muted-foreground/30 flex items-center justify-center hover:border-primary transition-colors flex-shrink-0"
                                        data-testid={`button-check-${item.id}`}
                                      />
                                      <span className="flex-1 text-sm">{item.name}</span>
                                      {item.amount && item.amount !== "1" && (
                                        <Badge variant="outline" className="text-xs">{item.amount} {item.unit}</Badge>
                                      )}
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                                        onClick={() => handleTogglePantry(item.id)}
                                        data-testid={`button-pantry-${item.id}`}
                                        title="Already in pantry"
                                      >
                                        <Check className="h-3 w-3" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-destructive"
                                        onClick={() => handleRemoveGroceryItem(item.id)}
                                        data-testid={`button-remove-${item.id}`}
                                      >
                                        <X className="h-3 w-3" />
                                      </Button>
                                    </div>
                                  ))}
                                </div>
                              ));
                            })()}
                          </div>
                        )}
                        
                        {checkedCount > 0 && (
                          <div className="space-y-2">
                            <h4 className="text-xs font-medium text-muted-foreground flex items-center gap-2">
                              Got It ({checkedCount})
                            </h4>
                            <div className="space-y-1">
                              {groceryList.items.filter(i => i.isChecked).map((item) => (
                                <div
                                  key={item.id}
                                  className="flex items-center gap-2 p-2 rounded-lg bg-muted/30 group"
                                >
                                  <button
                                    onClick={() => handleToggleGroceryCheck(item.id)}
                                    className="w-5 h-5 rounded border-2 border-primary bg-primary flex items-center justify-center"
                                    data-testid={`button-uncheck-${item.id}`}
                                  >
                                    <Check className="h-3 w-3 text-primary-foreground" />
                                  </button>
                                  <span className="flex-1 text-sm line-through text-muted-foreground">{item.name}</span>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-destructive"
                                    onClick={() => handleRemoveGroceryItem(item.id)}
                                  >
                                    <X className="h-3 w-3" />
                                  </Button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        
                        {pantryCount > 0 && (
                          <div className="space-y-2">
                            <h4 className="text-xs font-medium text-muted-foreground flex items-center gap-2">
                              Already in Pantry ({pantryCount})
                            </h4>
                            <div className="space-y-1">
                              {groceryList.items.filter(i => i.isInPantry).map((item) => (
                                <div
                                  key={item.id}
                                  className="flex items-center gap-2 p-2 rounded-lg bg-emerald-500/5 group"
                                >
                                  <div className="w-5 h-5 rounded bg-emerald-500/20 flex items-center justify-center">
                                    <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                  </div>
                                  <span className="flex-1 text-sm text-muted-foreground">{item.name}</span>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                                    onClick={() => handleTogglePantry(item.id)}
                                  >
                                    <X className="h-3 w-3" />
                                  </Button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </section>
            )}
            
            {/* Recipe Box Section */}
            {(selectedNutritionCategory === "meal-prep" || !selectedNutritionCategory) && (
              <section className="space-y-4" data-testid="section-recipe-box">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-amber-500/10 rounded-lg">
                      <ChefHat className="h-4 w-4 text-amber-500" />
                    </div>
                    <h2 className="font-semibold text-foreground">Recipe Box</h2>
                  </div>
                  {savedRecipes.length > 0 && (
                    <Badge variant="secondary" className="text-xs">
                      {savedRecipes.length} saved
                    </Badge>
                  )}
                </div>
                
                <Card>
                  <CardContent className="p-4 space-y-4">
                    <p className="text-sm text-muted-foreground">
                      Save recipes from meal plans or add your own favorites. 
                      Add ingredients directly to your grocery list.
                    </p>
                    
                    {savedRecipes.length === 0 ? (
                      <div className="text-center py-6 text-muted-foreground">
                        <Heart className="h-8 w-8 mx-auto mb-2 opacity-50" />
                        <p className="text-sm">No saved recipes yet.</p>
                        <p className="text-xs mt-1">Save recipes from meal plans to see them here.</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {savedRecipes.slice(0, 5).map((recipe) => (
                          <Card key={recipe.id} className="hover-elevate">
                            <CardContent className="p-3 flex items-center gap-3">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <h4 className="font-medium text-sm text-foreground truncate">{recipe.title}</h4>
                                  {recipe.isFavorite && (
                                    <Heart className="h-3 w-3 text-red-500 fill-red-500 flex-shrink-0" />
                                  )}
                                </div>
                                <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                                  <Clock className="h-3 w-3" />
                                  <span>{recipe.prepTime + recipe.cookTime} min</span>
                                  <span className="text-muted-foreground/50">|</span>
                                  <span>{recipe.ingredients.length} ingredients</span>
                                </div>
                              </div>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  addRecipeIngredientsToGroceryList(recipe.id);
                                  setGroceryList(getActiveGroceryList());
                                  toast({ 
                                    title: "Added to grocery list", 
                                    description: `${recipe.ingredients.length} ingredients added.` 
                                  });
                                }}
                                data-testid={`button-add-recipe-to-grocery-${recipe.id}`}
                              >
                                <ShoppingBag className="h-3 w-3 mr-1" />
                                Add
                              </Button>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </section>
            )}

            {/* Wave 6.3: AI Picks Section */}
            <section className="space-y-4" data-testid="section-ai-picks-nutrition">
              <div className="flex flex-wrap items-center gap-2">
                <div className="p-1.5 bg-primary/10 rounded-lg flex-shrink-0">
                  <Sparkles className="h-4 w-4 text-primary" />
                </div>
                <h2 className="font-semibold text-foreground flex-shrink-0">Picked for You</h2>
                <span className="text-xs text-muted-foreground">
                  Based on your {currentEnergy} energy
                </span>
              </div>
              
              <div className="grid gap-3">
                {nutritionAIPicks.map((pick) => {
                  const isSelected = aiPickSelectedId === pick.id;
                  return (
                    <Card
                      key={pick.id}
                      className={`cursor-pointer transition-all ${
                        isSelected 
                          ? "ring-2 ring-primary bg-primary/5" 
                          : "hover-elevate"
                      }`}
                      onClick={() => handleAIPickSelect(pick)}
                      data-testid={`card-ai-pick-${pick.id}`}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="font-medium text-foreground">{pick.title}</h3>
                              <Badge variant="secondary" className="text-xs">
                                {pick.tag}
                              </Badge>
                            </div>
                            <p className="text-sm text-muted-foreground mb-2">
                              {pick.why}
                            </p>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              <span>{pick.duration} min</span>
                            </div>
                          </div>
                          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                            isSelected 
                              ? "border-primary bg-primary" 
                              : "border-muted-foreground/30"
                          }`}>
                            {isSelected && <Check className="w-3 h-3 text-primary-foreground" />}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
              
              <div className="flex items-center justify-between gap-4">
                {!aiPickSelectedId && (
                  <span className="text-sm text-muted-foreground">Pick 1 option to save</span>
                )}
                <Button
                  disabled={!aiPickSelectedId}
                  onClick={handleSaveAIPick}
                  className={aiPickSelectedId ? "" : "ml-auto"}
                  data-testid="button-save-ai-pick-nutrition"
                >
                  <Heart className="h-4 w-4 mr-2" />
                  Save
                </Button>
              </div>
            </section>

            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <Zap className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-medium text-foreground">Suggest meals for today</h3>
                      <p className="text-sm text-muted-foreground">
                        Quick ideas based on your energy and time
                      </p>
                    </div>
                  </div>
                  <Button 
                    onClick={() => {
                      setSuggestStep("energy");
                      setSuggestEnergy(null);
                      setSuggestMealType("any");
                      setSuggestMealsOpen(true);
                    }}
                    data-testid="button-suggest-meals"
                  >
                    Start
                  </Button>
                </div>
              </CardContent>
            </Card>
            
            {!hasPreferences ? (
              <Card className="border-dashed">
                <CardContent className="p-6 text-center space-y-4">
                  <div className="w-12 h-12 mx-auto bg-primary/10 rounded-full flex items-center justify-center">
                    <Utensils className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground mb-1">Set Your Preferences</h3>
                    <p className="text-sm text-muted-foreground">
                      Tell us about your dietary needs so we can personalize your meal plans
                    </p>
                  </div>
                  <Button onClick={() => setPrefsOpen(true)} data-testid="button-set-preferences">
                    <Settings2 className="w-4 h-4 mr-2" />
                    Set Preferences
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base">Your Preferences</CardTitle>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => setPrefsOpen(true)}
                      data-testid="button-edit-preferences"
                    >
                      <Settings2 className="w-4 h-4 mr-1" />
                      Edit
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {prefs?.dietaryStyle && (
                    <div className="flex items-center gap-2">
                      <Leaf className="w-4 h-4 text-muted-foreground" />
                      <span className="text-sm capitalize">{prefs.dietaryStyle}</span>
                    </div>
                  )}
                  {prefs?.restrictions && prefs.restrictions.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {prefs.restrictions.map((r) => (
                        <Badge key={r} variant="secondary" className="text-xs">
                          {r}
                        </Badge>
                      ))}
                    </div>
                  )}
                  {bodyProfile?.bodyGoal && prefs?.syncWithBodyGoal && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Check className="w-4 h-4 text-emerald-500" />
                      Synced with your body goal
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {hasPreferences && recommendedPlan && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-primary" />
                  <h2 className="font-semibold text-foreground">Recommended for You</h2>
                </div>
                <Card className="hover-elevate cursor-pointer" data-testid="card-recommended-meal">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <h3 className="font-medium text-foreground mb-1">{recommendedPlan.title}</h3>
                        <p className="text-sm text-muted-foreground mb-2">
                          {recommendedPlan.description}
                        </p>
                        <div className="text-sm text-muted-foreground">
                          {recommendedPlan.meals.length} meals included
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* My Plans shortcut — scroll back to top for the interactive plan selector */}
            {dbMealPlans.length > 0 && (
              <div className="flex items-center justify-between py-2 px-4 bg-emerald-500/5 rounded-xl border border-emerald-500/15" data-testid="section-imported-meal-plans">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-emerald-500" />
                  <span className="text-sm font-medium text-foreground">{dbMealPlans.length} imported plan{dbMealPlans.length > 1 ? "s" : ""} — see top</span>
                </div>
                <button
                  className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1"
                  onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                  data-testid="button-scroll-to-plans"
                >
                  Back to top <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            )}

            <div className="space-y-3">
              <h2 className="font-semibold flex items-center gap-2">
                <Utensils className="w-4 h-4" />
                Browse Meal Plans
              </h2>
              <div className="space-y-2">
                {filteredMealPlans.map((plan, index) => {
                  const totalNutrition = plan.meals.some(m => m.nutrition) ? getTotalNutrition(plan) : null;
                  
                  return (
                    <Card 
                      key={index} 
                      className="hover-elevate cursor-pointer"
                      data-testid={`card-meal-plan-${index}`}
                      onClick={() => setExpandedPlan(expandedPlan === index ? null : index)}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="font-medium text-foreground">{plan.title}</h3>
                              {expandedPlan === index ? (
                                <ChevronUp className="w-4 h-4 text-muted-foreground" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-muted-foreground" />
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground mb-2">
                              {plan.description}
                            </p>
                            <div className="flex flex-wrap gap-1 items-center">
                              {plan.tags.slice(0, 3).map((tag) => (
                                <Badge key={tag} variant="outline" className="text-xs">
                                  {tag}
                                </Badge>
                              ))}
                              {totalNutrition && (
                                <Badge variant="secondary" className="text-xs gap-1">
                                  <Zap className="w-3 h-3" />
                                  {totalNutrition.calories} kcal
                                </Badge>
                              )}
                            </div>
                          </div>
                        <Button 
                          size="sm" 
                          variant={isMealPlanSaved(plan.title) ? "secondary" : "outline"}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!isMealPlanSaved(plan.title)) {
                              handleSaveMealPlan(plan);
                            }
                          }}
                          disabled={isMealPlanSaved(plan.title)}
                          data-testid={`button-save-meal-${index}`}
                        >
                          {isMealPlanSaved(plan.title) ? (
                            <><Check className="h-4 w-4 mr-1" /> Saved</>
                          ) : (
                            "Save"
                          )}
                        </Button>
                      </div>
                      
                      {expandedPlan === index && (
                        <div className="mt-4 pt-4 border-t space-y-4">
                          <h4 className="text-sm font-medium text-foreground">Meals in this plan:</h4>
                          {plan.meals.map((meal, mealIdx) => (
                            <div 
                              key={mealIdx} 
                              className="bg-muted/50 rounded-lg p-3 space-y-2"
                            >
                              <div 
                                className="flex items-center justify-between cursor-pointer"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const mealKey = `${index}-${mealIdx}`;
                                  setExpandedMeal(expandedMeal === mealKey ? null : mealKey);
                                }}
                              >
                                <div className="flex items-center gap-2">
                                  <h5 className="font-medium text-sm text-foreground">{meal.name}</h5>
                                  {expandedMeal === `${index}-${mealIdx}` ? (
                                    <ChevronUp className="w-3 h-3 text-muted-foreground" />
                                  ) : (
                                    <ChevronDown className="w-3 h-3 text-muted-foreground" />
                                  )}
                                </div>
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {meal.prepTime} min · {meal.nutrition.calories} kcal
                                </span>
                              </div>
                              
                              {meal.nutrition && (
                                <div className="grid grid-cols-4 gap-2 text-xs">
                                  <div className="text-center">
                                    <div className="font-medium text-foreground">{meal.nutrition.calories}</div>
                                    <div className="text-muted-foreground">kcal</div>
                                  </div>
                                  <div className="text-center">
                                    <div className="font-medium text-foreground">{meal.nutrition.protein}g</div>
                                    <div className="text-muted-foreground">protein</div>
                                  </div>
                                  <div className="text-center">
                                    <div className="font-medium text-foreground">{meal.nutrition.carbs}g</div>
                                    <div className="text-muted-foreground">carbs</div>
                                  </div>
                                  <div className="text-center">
                                    <div className="font-medium text-foreground">{meal.nutrition.fat}g</div>
                                    <div className="text-muted-foreground">fat</div>
                                  </div>
                                </div>
                              )}
                              
                              {expandedMeal === `${index}-${mealIdx}` && (
                                <div className="mt-3 space-y-3">
                                  <div className="grid grid-cols-4 gap-2 p-2 rounded-md bg-background/50 border">
                                    <div className="text-center">
                                      <p className="text-xs font-semibold text-foreground">{meal.nutrition.protein}g</p>
                                      <p className="text-xs text-muted-foreground">Protein</p>
                                    </div>
                                    <div className="text-center">
                                      <p className="text-xs font-semibold text-foreground">{meal.nutrition.carbs}g</p>
                                      <p className="text-xs text-muted-foreground">Carbs</p>
                                    </div>
                                    <div className="text-center">
                                      <p className="text-xs font-semibold text-foreground">{meal.nutrition.fat}g</p>
                                      <p className="text-xs text-muted-foreground">Fat</p>
                                    </div>
                                  </div>
                                  <div>
                                    <h6 className="text-xs font-medium text-muted-foreground mb-1">Nutrition:</h6>
                                    <p className="text-xs text-foreground font-medium">
                                      Calories {meal.nutrition.calories} kcal • P {meal.nutrition.protein}g • C {meal.nutrition.carbs}g • F {meal.nutrition.fat}g
                                    </p>
                                  </div>

                                  <div>
                                    <h6 className="text-xs font-medium text-muted-foreground mb-1">Ingredients:</h6>
                                    <ul className="space-y-0.5">
                                      {meal.ingredients.map((ing, ingIdx) => (
                                        <li key={ingIdx} className="text-xs text-muted-foreground flex items-start gap-1">
                                          <span className="text-primary">•</span> {ing}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                  
                                  <div>
                                    <h6 className="text-xs font-medium text-muted-foreground mb-1">Instructions:</h6>
                                    <ol className="space-y-1 list-decimal list-inside">
                                      {meal.instructions.map((inst, instIdx) => (
                                        <li key={instIdx} className="text-xs text-muted-foreground">{inst}</li>
                                      ))}
                                    </ol>
                                  </div>
                                  
                                  <div className="flex flex-wrap gap-2 pt-2 border-t border-dashed">
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleSaveMealAsRecipe(meal, plan.title);
                                      }}
                                      disabled={isRecipeSaved(meal.name)}
                                      data-testid={`button-save-recipe-${index}-${mealIdx}`}
                                    >
                                      {isRecipeSaved(meal.name) ? (
                                        <><Check className="h-3 w-3 mr-1" /> In Recipe Box</>
                                      ) : (
                                        <><Heart className="h-3 w-3 mr-1" /> Save Recipe</>
                                      )}
                                    </Button>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        let list = groceryList;
                                        if (!list) {
                                          list = createGroceryList("Shopping List");
                                        }
                                        for (const ing of meal.ingredients) {
                                          addItemToGroceryList(list.id, {
                                            name: ing,
                                            amount: "1",
                                            unit: "",
                                            category: "Other",
                                            isChecked: false,
                                            isInPantry: false,
                                            sourceRecipeIds: [],
                                            sourceMealPlanIds: [plan.title],
                                            notes: `From ${meal.name}`,
                                          });
                                        }
                                        setGroceryList(getActiveGroceryList());
                                        toast({
                                          title: "Added to grocery list",
                                          description: `${meal.ingredients.length} ingredients added.`,
                                        });
                                      }}
                                      data-testid={`button-add-ingredients-${index}-${mealIdx}`}
                                    >
                                      <ShoppingBag className="h-3 w-3 mr-1" />
                                      Add Ingredients
                                    </Button>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        promptAddMealToCalendar(meal.name, "meal", meal.prepTime, {
                                          ingredients: meal.ingredients,
                                          instructions: meal.instructions,
                                          nutrition: meal.nutrition,
                                          tags: plan.tags,
                                          planTitle: plan.title,
                                        });
                                      }}
                                      data-testid={`button-schedule-meal-${index}-${mealIdx}`}
                                    >
                                      <Calendar className="h-3 w-3 mr-1" />
                                      Schedule
                                    </Button>
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
                })}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="videos" className="mt-4 space-y-6">
            <div className="flex flex-wrap gap-2">
              {VIDEO_CATEGORIES.map((cat) => (
                <Badge
                  key={cat}
                  variant={videoCategory === cat ? "default" : "outline"}
                  className="cursor-pointer"
                  onClick={() => setVideoCategory(cat)}
                  data-testid={`badge-video-category-${cat.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  {cat}
                </Badge>
              ))}
            </div>

            <div className="grid gap-4">
              {COOKING_VIDEOS.filter(v => videoCategory === "All" || v.category === videoCategory).map((video) => (
                <Card 
                  key={video.id} 
                  className="hover-elevate cursor-pointer overflow-visible"
                  data-testid={`card-video-${video.id}`}
                  onClick={() => setExpandedVideo(expandedVideo === video.id ? null : video.id)}
                >
                  <CardContent className="p-0">
                    <div className="flex gap-4 p-4">
                      <div className="relative w-28 h-20 bg-muted rounded-md flex-shrink-0 flex items-center justify-center overflow-hidden">
                        {video.youtubeVideoId ? (
                          <img 
                            src={getYouTubeThumbnail(video.youtubeVideoId)} 
                            alt={video.title}
                            className="absolute inset-0 w-full h-full object-cover"
                          />
                        ) : (
                          <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/5" />
                        )}
                        <div className="relative z-10 w-10 h-10 rounded-full bg-background/90 flex items-center justify-center">
                          <Play className="w-5 h-5 text-primary ml-0.5" />
                        </div>
                        <div className="absolute bottom-1 right-1 bg-background/90 px-1.5 py-0.5 rounded text-xs font-medium">
                          {video.duration}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-medium text-sm text-foreground mb-1 line-clamp-1">{video.title}</h3>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="flex-shrink-0 -mt-1 -mr-2"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSaveVideo(video.id);
                            }}
                            data-testid={`button-save-video-${video.id}`}
                          >
                            <Heart 
                              className={`w-4 h-4 ${savedVideos.includes(video.id) ? 'fill-primary text-primary' : ''}`} 
                            />
                          </Button>
                        </div>
                        <p className="text-xs text-muted-foreground mb-2 line-clamp-2">{video.description}</p>
                        <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Timer className="w-3 h-3" />
                            {video.duration}
                          </span>
                          <span className="flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            {video.servings}
                          </span>
                          <Badge variant="secondary" className="text-xs capitalize">
                            {video.difficulty}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    
                    {expandedVideo === video.id && (
                      <div className="px-4 pb-4 pt-2 border-t mt-2 space-y-3">
                        <p className="text-sm text-muted-foreground">{video.description}</p>
                        <div className="flex flex-wrap gap-1">
                          {video.tags.map((tag) => (
                            <Badge key={tag} variant="outline" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                        <div className="pt-2">
                          <Button
                            variant="default"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(video.youtubeSearch || video.title)}`, '_blank');
                            }}
                            data-testid={`button-watch-video-${video.id}`}
                          >
                            <Play className="w-4 h-4 mr-2" />
                            Find on YouTube
                          </Button>
                        </div>
                      </div>
                    )}
                    
                    {expandedVideo !== video.id && (
                      <div className="px-4 pb-3">
                        <div className="flex flex-wrap gap-1">
                          {video.tags.slice(0, 2).map((tag) => (
                            <Badge key={tag} variant="outline" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                          {video.tags.length > 2 && (
                            <Badge variant="outline" className="text-xs">
                              +{video.tags.length - 2}
                            </Badge>
                          )}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>

            {COOKING_VIDEOS.filter(v => videoCategory === "All" || v.category === videoCategory).length === 0 && (
              <div className="text-center py-8">
                <Video className="w-12 h-12 mx-auto text-muted-foreground/50 mb-3" />
                <p className="text-muted-foreground">No videos in this category yet</p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="swap" className="mt-4 space-y-6">
            <Card>
              <CardContent className="p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Info className="w-4 h-4" />
                    <span>Find alternatives based on your dietary restrictions</span>
                  </div>
                  <BannedIngredientsButton />
                </div>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Search ingredient (milk, eggs, chicken...)"
                    value={ingredientSearch}
                    onChange={(e) => {
                      setIngredientSearch(e.target.value);
                      setAiIngredientSuggestion(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && ingredientSearch.trim()) {
                        setSubstituteIngredient(ingredientSearch.trim());
                        setSubstituteDialogOpen(true);
                      }
                    }}
                    className="pl-10"
                    data-testid="input-ingredient-search"
                  />
                  {ingredientSearch && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute right-1 top-1/2 -translate-y-1/2"
                      onClick={() => {
                        setIngredientSearch("");
                        setAiIngredientSuggestion(null);
                        ingredientAiMutation.reset();
                      }}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  )}
                </div>
                <Button
                  onClick={() => {
                    if (ingredientSearch.trim()) {
                      setSubstituteIngredient(ingredientSearch.trim());
                      setSubstituteDialogOpen(true);
                    }
                  }}
                  disabled={!ingredientSearch.trim()}
                  data-testid="button-find-substitutes"
                >
                  <ArrowRightLeft className="w-4 h-4 mr-2" />
                  Find Substitutes
                </Button>
                <div className="flex gap-2">
                  <Badge 
                    variant={filterType === "all" ? "default" : "outline"}
                    className="cursor-pointer"
                    onClick={() => setFilterType("all")}
                  >
                    All
                  </Badge>
                  <Badge 
                    variant={filterType === "homemade" ? "default" : "outline"}
                    className="cursor-pointer"
                    onClick={() => setFilterType("homemade")}
                  >
                    <ChefHat className="w-3 h-3 mr-1" />
                    Homemade
                  </Badge>
                  <Badge 
                    variant={filterType === "store" ? "default" : "outline"}
                    className="cursor-pointer"
                    onClick={() => setFilterType("store")}
                  >
                    <ShoppingBag className="w-3 h-3 mr-1" />
                    Store-bought
                  </Badge>
                </div>
              </CardContent>
            </Card>

            {prefs?.restrictions && prefs.restrictions.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm text-muted-foreground">Filtering for:</span>
                {prefs.restrictions.map(r => (
                  <Badge key={r} variant="secondary" className="text-xs">{r}</Badge>
                ))}
              </div>
            )}

            {/* AI Ingredient Suggestions - inline help */}
            {ingredientAiMutation.isPending && (
              <Card className="bg-primary/5 border-primary/20">
                <CardContent className="p-4 flex items-center gap-3">
                  <Loader2 className="w-5 h-5 text-primary animate-spin" />
                  <span className="text-sm">Looking up alternatives...</span>
                </CardContent>
              </Card>
            )}
            
            {aiIngredientSuggestion && !ingredientAiMutation.isPending && (
              <Card className="bg-primary/5 border-primary/20">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Wand2 className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium">Suggestions for "{ingredientSearch}"</span>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap break-words">
                    {aiIngredientSuggestion}
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setAiIngredientSuggestion(null);
                      ingredientAiMutation.reset();
                    }}
                    data-testid="button-dismiss-ai-suggestion"
                  >
                    <X className="w-3 h-3 mr-1" />
                    Dismiss
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* No results prompt */}
            {ingredientSearch.trim() && filteredIngredients.length === 0 && !aiIngredientSuggestion && !ingredientAiMutation.isPending && (
              <Card className="border-dashed">
                <CardContent className="p-6 text-center space-y-3">
                  <Search className="w-8 h-8 mx-auto text-muted-foreground/50" />
                  <p className="text-sm text-muted-foreground">
                    No matches for "{ingredientSearch}"
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      ingredientAiMutation.reset();
                      ingredientAiMutation.mutate(ingredientSearch.trim());
                    }}
                    data-testid="button-ask-ai-ingredient"
                  >
                    <Wand2 className="w-4 h-4 mr-2" />
                    Ask for suggestions
                  </Button>
                </CardContent>
              </Card>
            )}

            <div className="space-y-3">
              {filteredIngredients.map((ingredient, idx) => (
                <Card 
                  key={idx} 
                  className={`hover-elevate cursor-pointer ${selectedIngredient?.original === ingredient.original ? 'ring-2 ring-primary' : ''}`}
                  onClick={() => setSelectedIngredient(selectedIngredient?.original === ingredient.original ? null : ingredient)}
                  data-testid={`card-ingredient-${ingredient.original.toLowerCase()}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                          <ArrowRightLeft className="w-5 h-5 text-muted-foreground" />
                        </div>
                        <div>
                          <h3 className="font-medium text-foreground">{ingredient.original}</h3>
                          <p className="text-sm text-muted-foreground">
                            {getRelevantAlternatives(ingredient).length} alternatives
                          </p>
                        </div>
                      </div>
                      <ChevronRight className={`w-5 h-5 text-muted-foreground transition-transform ${selectedIngredient?.original === ingredient.original ? 'rotate-90' : ''}`} />
                    </div>

                    {selectedIngredient?.original === ingredient.original && (
                      <div className="mt-4 pt-4 border-t space-y-3">
                        {getRelevantAlternatives(ingredient).map((alt, altIdx) => (
                          <div key={altIdx} className="p-3 bg-muted/30 rounded-md space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-sm text-foreground">{alt.name}</span>
                              <Badge variant="outline" className="text-xs">
                                {alt.type === "homemade" ? (
                                  <><ChefHat className="w-3 h-3 mr-1" />Homemade</>
                                ) : (
                                  <><ShoppingBag className="w-3 h-3 mr-1" />Store</>
                                )}
                              </Badge>
                            </div>
                            <p className="text-sm text-muted-foreground">{alt.description}</p>
                            <div className="flex flex-wrap gap-1">
                              {alt.forRestrictions.map(r => (
                                <Badge key={r} variant="secondary" className="text-xs">{r}</Badge>
                              ))}
                            </div>
                            {alt.howToMake && (
                              <div className="pt-2 border-t border-muted">
                                <p className="text-xs text-muted-foreground font-medium mb-1">How to make:</p>
                                <p className="text-sm">{alt.howToMake}</p>
                              </div>
                            )}
                            {alt.whereToBuy && (
                              <div className="pt-2 border-t border-muted">
                                <p className="text-xs text-muted-foreground font-medium mb-1">Where to buy:</p>
                                <p className="text-sm">{alt.whereToBuy}</p>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>

        {/* Your Resources Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Your Resources
            </h2>
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setDocumentImportOpen(true)}
                data-testid="button-import-meal-document"
              >
                <Sparkles className="w-4 h-4 mr-1" />
                Import
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setResourceDialogOpen(true)}
                data-testid="button-add-meal-resource"
              >
                <Plus className="w-4 h-4 mr-1" />
                Add
              </Button>
            </div>
          </div>
          
          {userResources.length === 0 ? (
            <Card>
              <CardContent className="p-4 text-center text-muted-foreground">
                <p className="text-sm">Save your own recipes, meal plans, or links here.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {userResources.map((resource) => (
                <Card key={resource.id} className="hover-elevate" data-testid={`card-meal-resource-${resource.id}`}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <div className="w-8 h-8 rounded-md bg-muted flex items-center justify-center shrink-0">
                          {resource.variant === "link" ? (
                            <Link2 className="w-4 h-4 text-muted-foreground" />
                          ) : (
                            <FileText className="w-4 h-4 text-muted-foreground" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-medium text-foreground truncate">{resource.title}</h4>
                          {resource.description && (
                            <p className="text-sm text-muted-foreground truncate">{resource.description}</p>
                          )}
                          {resource.variant === "link" && resource.url && (
                            <a 
                              href={resource.url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="text-xs text-primary hover:underline truncate block"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {resource.url}
                            </a>
                          )}
                          {resource.variant === "file" && resource.fileData && (
                            <p className="text-xs text-muted-foreground">
                              {resource.fileData.fileName}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        {resource.variant === "link" && resource.url && (
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => window.open(resource.url, "_blank")}
                            data-testid={`button-open-meal-resource-${resource.id}`}
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Button>
                        )}
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            deleteUserResource(resource.id);
                            setUserResources(getUserResourcesByType("meal_plan"));
                            toast({ title: "Resource removed" });
                          }}
                          data-testid={`button-delete-meal-resource-${resource.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        <ResourceFormDialog
          open={resourceDialogOpen}
          onOpenChange={setResourceDialogOpen}
          resourceType="meal_plan"
          onSaved={() => {
            setUserResources(getUserResourcesByType("meal_plan"));
            toast({ title: "Resource saved" });
          }}
        />

        <DocumentImportFlow
          open={documentImportOpen}
          onClose={() => setDocumentImportOpen(false)}
          context="nutrition"
          onComplete={() => {
            setUserResources(getUserResourcesByType("meal_plan"));
            toast({ title: "Items imported to your meal library" });
          }}
        />

        <MealPreferencesDialog
          open={prefsOpen}
          onClose={() => setPrefsOpen(false)}
          onSave={handleSavePreferences}
          initialPrefs={prefs}
          hasBodyProfile={!!bodyProfile?.bodyGoal}
        />

        <Dialog open={suggestMealsOpen} onOpenChange={setSuggestMealsOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>
                {suggestStep === "energy" && "How much energy for cooking today?"}
                {suggestStep === "mealType" && "What meal are we planning?"}
                {suggestStep === "results" && "Here are some ideas for you"}
              </DialogTitle>
              <DialogDescription>
                {suggestStep === "energy" && "This helps me suggest the right prep level"}
                {suggestStep === "mealType" && "Just to narrow things down a bit"}
                {suggestStep === "results" && "Pick one that feels doable, or browse for more"}
              </DialogDescription>
            </DialogHeader>
            
            {suggestStep === "energy" && (
              <div className="grid grid-cols-3 gap-3 py-4">
                {([
                  { level: "low" as const, label: "Low", desc: "Quick & easy" },
                  { level: "medium" as const, label: "Medium", desc: "Some effort" },
                  { level: "high" as const, label: "High", desc: "Ready to cook" },
                ]).map((option) => (
                  <Button
                    key={option.level}
                    variant={suggestEnergy === option.level ? "default" : "outline"}
                    className="h-auto py-4 flex flex-col gap-1"
                    onClick={() => {
                      setSuggestEnergy(option.level);
                      setSuggestStep("results");
                    }}
                    data-testid={`button-meal-energy-${option.level}`}
                  >
                    <span className="font-medium text-foreground">{option.label}</span>
                    <span className="text-xs opacity-70">{option.desc}</span>
                  </Button>
                ))}
              </div>
            )}
            
            {suggestStep === "results" && (
              <div className="space-y-3 py-4">
                <p className="text-xs text-muted-foreground text-center">
                  {selectedSuggestionId ? "Tap Save to add to calendar" : "Pick 1 option to save."}
                </p>
                {getMealSuggestions().map((meal) => {
                  const isSelected = selectedSuggestionId === meal.id;
                  return (
                    <Card 
                      key={meal.id} 
                      className={`hover-elevate cursor-pointer transition-all ${isSelected ? 'ring-2 ring-primary bg-primary/5' : ''}`}
                      onClick={() => setSelectedSuggestionId(isSelected ? null : meal.id)}
                      data-testid={`card-meal-suggestion-${meal.id}`}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            {isSelected && <Check className="h-5 w-5 text-primary flex-shrink-0" />}
                            <div>
                              <h4 className="font-medium text-foreground">{meal.name}</h4>
                              <p className="text-sm text-muted-foreground">
                                {meal.prepTime} min prep - {meal.planTitle}
                              </p>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
                
                <div className="flex gap-2 pt-2">
                  <Button 
                    variant="ghost" 
                    className="flex-1"
                    onClick={() => {
                      setSuggestStep("energy");
                      setSuggestEnergy(null);
                      setSelectedSuggestionId(null);
                    }}
                    data-testid="button-different-meals"
                  >
                    Different options
                  </Button>
                  <Button 
                    className="flex-1"
                    disabled={!selectedSuggestionId}
                    onClick={() => {
                      const suggestions = getMealSuggestions();
                      const selected = suggestions.find(m => m.id === selectedSuggestionId);
                      if (selected) {
                        promptAddMealToCalendar(selected.name, "meal", selected.prepTime, {
                          ingredients: selected.ingredients,
                          instructions: selected.instructions,
                          nutrition: selected.nutrition,
                          tags: selected.tags,
                          planTitle: selected.planTitle,
                        });
                        setSuggestMealsOpen(false);
                        setSelectedSuggestionId(null);
                        setSuggestStep("energy");
                        setSuggestEnergy(null);
                      }
                    }}
                    data-testid="button-save-meal-suggestion"
                  >
                    <Calendar className="w-4 h-4 mr-1" />
                    Save
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {addItem && (
          <AddToSheet
            item={addItem}
            open={!!addItem}
            onOpenChange={(open) => {
              if (!open) {
                setAddItem(null);
                setPendingMeal(null);
              }
            }}
          />
        )}

        <PlanningScopeDialog {...PlanningScopeDialogProps} />
        
        <IngredientSubstitutesDialog
          open={substituteDialogOpen}
          onOpenChange={setSubstituteDialogOpen}
          ingredient={substituteIngredient}
          context={substituteContext}
          excludedIngredients={getAllExcludedIngredients()}
          onSelectSubstitute={(original, substitute) => {
            toast({ 
              title: "Substitute selected", 
              description: `Use ${substitute} instead of ${original}` 
            });
          }}
        />
        </div>
      </div>
    </div>
  );
}

interface MealPreferencesDialogProps {
  open: boolean;
  onClose: () => void;
  onSave: (prefs: MealPrepPreferences) => void;
  initialPrefs: MealPrepPreferences | null;
  hasBodyProfile: boolean;
}

function MealPreferencesDialog({ open, onClose, onSave, initialPrefs, hasBodyProfile }: MealPreferencesDialogProps) {
  const [prefs, setPrefs] = useState<MealPrepPreferences>({
    dietaryStyle: null,
    restrictions: [],
    allergies: [],
    dislikedIngredients: [],
    bannedIngredients: [],
    caloricTarget: null,
    mealsPerDay: 3,
    syncWithBodyGoal: true,
    notes: "",
    updatedAt: Date.now(),
  });

  useEffect(() => {
    if (open && initialPrefs) {
      setPrefs(initialPrefs);
    }
  }, [open, initialPrefs]);

  const toggleRestriction = (r: string) => {
    const restrictions = prefs.restrictions.includes(r)
      ? prefs.restrictions.filter(x => x !== r)
      : [...prefs.restrictions, r];
    setPrefs({ ...prefs, restrictions });
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Meal Preferences</DialogTitle>
          <DialogDescription>
            Tell us about your dietary needs
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="space-y-3">
            <h4 className="font-medium text-sm text-foreground">Dietary Style</h4>
            <div className="grid grid-cols-2 gap-2">
              {DIETARY_STYLES.map((style) => (
                <button
                  key={style.id}
                  onClick={() => setPrefs({ ...prefs, dietaryStyle: style.id })}
                  className={`p-3 rounded-md text-left transition-colors ${
                    prefs.dietaryStyle === style.id 
                      ? "bg-primary text-primary-foreground" 
                      : "bg-muted/50 hover-elevate"
                  }`}
                  data-testid={`button-diet-${style.id}`}
                >
                  <div className="font-medium text-sm text-foreground">{style.label}</div>
                  <div className={`text-xs ${prefs.dietaryStyle === style.id ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                    {style.description}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="font-medium text-sm text-foreground">Restrictions & Preferences</h4>
            <div className="flex flex-wrap gap-2">
              {COMMON_RESTRICTIONS.map((r) => (
                <Badge
                  key={r}
                  variant={prefs.restrictions.includes(r) ? "default" : "outline"}
                  className="cursor-pointer"
                  onClick={() => toggleRestriction(r)}
                  data-testid={`badge-restriction-${r.toLowerCase().replace(/\s+/g, "-")}`}
                >
                  {r}
                </Badge>
              ))}
            </div>
          </div>

          {hasBodyProfile && (
            <div className="flex items-center justify-between p-3 bg-muted/30 rounded-md">
              <div className="flex items-center gap-2">
                <Check className={`w-4 h-4 ${prefs.syncWithBodyGoal ? "text-emerald-500" : "text-muted-foreground"}`} />
                <span className="text-sm">Sync with my body goals</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPrefs({ ...prefs, syncWithBodyGoal: !prefs.syncWithBodyGoal })}
                data-testid="button-toggle-sync"
              >
                {prefs.syncWithBodyGoal ? "On" : "Off"}
              </Button>
            </div>
          )}
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={onClose} className="flex-1" data-testid="button-cancel-prefs">
            Cancel
          </Button>
          <Button onClick={() => onSave(prefs)} className="flex-1" data-testid="button-save-prefs">
            Save Preferences
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
