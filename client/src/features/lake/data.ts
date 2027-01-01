import { useState, useRef, useLayoutEffect } from "react";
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
  type State = { key: string; value: T; failed: boolean };
  function read(): State {
    try {
      const raw = (user ? localStorage : sessionStorage).getItem(key);
      return { key, value: raw ? JSON.parse(raw) : initial, failed: false };
    } catch {
      return { key, value: initial, failed: true };
    }
  }
  const [state, set] = useState<State>(read);
  // Resolve the new scope before rendering. An effect would leak one frame of the old value.
  const current = state.key === key ? state : read();
  if (current !== state) set(current);
  const live = useRef(key);
  useLayoutEffect(() => {
    live.current = key;
    return () => {
      live.current = "";
    };
  }, [key]);
  function update(next: T) {
    if (live.current !== key) return false;
    let failed = false;
    try {
      (user ? localStorage : sessionStorage).setItem(key, JSON.stringify(next));
    } catch {
      failed = true;
    }
    set({ key, value: next, failed });
    return !failed;
  }
  return [current.value, update, current.failed] as const;
}
