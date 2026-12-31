import { useQuery } from "@tanstack/react-query";
import { useOperatingCycle } from "@/hooks/use-life-projections";
import type { Budget, MealPlan } from "@shared/schema";
import { useCosmicHomePreference } from "./components/CosmicHomeShortcut";

function useOwnedRead<T>(path: string, owner: string | undefined) {
  return useQuery<T>({
    queryKey: [path, owner],
    queryFn: async ({ signal }) => {
      const response = await fetch(path, { credentials: "include", signal });
      if (!response.ok) throw new Error("This Home source could not load.");
      return response.json();
    },
    enabled: Boolean(owner),
    staleTime: 30_000,
    retry: false,
  });
}

export function usePersonalHomeSources(owner: string | undefined) {
  const cycle = useOperatingCycle(owner);
  const plans = useOwnedRead<MealPlan[]>("/api/meal-plans", owner);
  const budgets = useOwnedRead<Array<Budget & { spent: number }>>("/api/finance/budgets", owner);
  const cosmic = useCosmicHomePreference(owner);
  const cosmicEnabled = cosmic.isSuccess && cosmic.data?.astrologyEnabled === true;
  const meal = plans.isSuccess ? plans.data.find(plan => plan.userId === owner && plan.isActive && plan.title.trim()) : undefined;
  const ownedBudgets = budgets.isSuccess ? budgets.data.filter(budget => budget.userId === owner) : undefined;
  return {
    plan: cycle.isSuccess ? cycle.data : undefined,
    meal,
    budgetCount: ownedBudgets?.length,
    overBudgetCount: ownedBudgets?.filter(budget => budget.spent > budget.monthlyLimit).length,
    cosmicEnabled,
  };
}
