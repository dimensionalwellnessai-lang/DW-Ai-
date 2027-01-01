import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { calendarLocalDate } from "@/lib/calendar-view";
import type { HealthMetric, MealLog, WorkoutSession } from "@shared/schema";

export function useRecords<T extends { userId: string }>(path: string, enabled = true) {
  const { user } = useAuth();
  const query = useQuery<T[]>({
    queryKey: [path, "lake", user?.id],
    enabled: !!user && enabled,
    staleTime: 15000,
    retry: false,
    queryFn: async ({ signal }) => {
      const response = await fetch(path, { signal, credentials: "include" });
      if (!response.ok) throw Error("Unavailable");
      const records = await response.json();
      if (!Array.isArray(records)) throw Error("Unexpected data");
      return records.filter((r) => r.userId === user?.id);
    },
  });
  return { ...query, rows: query.data ?? [] };
}
export const useSessions = () => useRecords<WorkoutSession>("/api/workout-sessions");
export const useMeals = () => useRecords<MealLog>("/api/meal-logs");
export const useHealth = () => useRecords<HealthMetric>("/api/health-metrics");
export function daysAgo(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(0, 0, 0, 0);
  return d;
}
export const lastWeek = (date: string) =>
  date >= calendarLocalDate(daysAgo(6)) && date <= calendarLocalDate(new Date());
export function useDevice<T>(name: string, initial: T) {
  const { user } = useAuth();
  const key = "dwai.lake.1:" + name + (user ? ":owner:" + encodeURIComponent(user.id) : ":guest");
  const [failed, fail] = useState(false);
  const [value, set] = useState<T>(() => {
    try {
      const raw = (user ? localStorage : sessionStorage).getItem(key);
      return raw ? JSON.parse(raw) : initial;
    } catch {
      return initial;
    }
  });
  function update(next: T) {
    set(next);
    try {
      (user ? localStorage : sessionStorage).setItem(key, JSON.stringify(next));
      fail(false);
    } catch {
      fail(true);
    }
  }
  return [value, update, failed] as const;
}
