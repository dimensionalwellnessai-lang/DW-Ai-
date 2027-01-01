/**
 * useDailyCheckin – manages today's daily check-in for both auth and guest users.
 *
 * Auth users: data lives in /api/daily-checkins (PostgreSQL)
 * Guests: data lives in localStorage via guest-storage
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";
import {
  getTodayGuestCheckin,
  upsertGuestDailyCheckin,
  getRecentGuestCheckins,
  type GuestDailyCheckin,
} from "@/lib/guest-storage";

export interface DailyCheckinData {
  id: string;
  date: string;
  moodScore: number; // 1–5
  constraintType: string;
  constraintNote: string | null;
  createdAt: string | number;
}

export interface SubmitCheckinInput {
  date: string;
  moodScore: number;
  constraintType: string;
  constraintNote?: string;
}

function getTodayDate(): string {
  return format(new Date(), "yyyy-MM-dd");
}

// ── Public hook ────────────────────────────────────────────────────────────────

export function useDailyCheckin() {
  const { user, isLoading: authLoading } = useAuth();
  const isLoggedIn = Boolean(user);
  const qc = useQueryClient();
  const today = getTodayDate();

  // Auth: fetch from API (only when logged in)
  const authTodayQuery = useQuery<DailyCheckinData | null>({
    queryKey: ["daily-checkins", user?.id, "today", today],
    queryFn: async () => (await apiRequest("GET", `/api/daily-checkins/today?date=${today}`)).json(),
    enabled: isLoggedIn,
    retry: false,
  });

  // Guest: fetch from localStorage (only when not logged in)
  const guestTodayQuery = useQuery<GuestDailyCheckin | null>({
    queryKey: ["guest_daily_checkin_today", today],
    queryFn: () => getTodayGuestCheckin(today),
    enabled: !isLoggedIn && !authLoading,
    retry: false,
  });

  const authMutation = useMutation({
    networkMode: "always",
    mutationFn: async ({ input, owner }: { input: SubmitCheckinInput; owner: string }) => {
      const res = await apiRequest("POST", "/api/daily-checkins", { ...input, expectedOwner: owner });
      return res.json() as Promise<DailyCheckinData>;
    },
    onSuccess: (checkin, { owner }) => {
      if (qc.getQueryData<{ user?: { id?: string } }>(["/api/auth/me"])?.user?.id !== owner) return;
      qc.setQueryData(["daily-checkins", owner, "today", checkin.date], checkin);
      void qc.invalidateQueries({ queryKey: ["daily-checkins", owner, "recent"] });
    },
  });

  const guestMutation = useMutation({
    mutationFn: async (input: SubmitCheckinInput): Promise<GuestDailyCheckin> => {
      return upsertGuestDailyCheckin({
        date: input.date,
        moodScore: input.moodScore,
        constraintType: input.constraintType,
        constraintNote: input.constraintNote ?? null,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["guest_daily_checkin_today"] });
      qc.invalidateQueries({ queryKey: ["guest_daily_checkins_recent"] });
    },
  });

  if (user) {
    return {
      todayCheckin: authTodayQuery.data ?? null,
      isLoading: authLoading || authTodayQuery.isLoading,
      submitCheckin: (input: SubmitCheckinInput) => authMutation.mutateAsync({ input, owner: user.id }),
      isSubmitting: authMutation.isPending,
      submissionFailed: authMutation.isError,
      today,
    };
  }

  return {
    todayCheckin: guestTodayQuery.data ?? null,
    isLoading: authLoading || guestTodayQuery.isLoading,
    submitCheckin: guestMutation.mutateAsync,
    isSubmitting: guestMutation.isPending,
    submissionFailed: guestMutation.isError,
    today,
  };
}

// ── Recent check-ins utility (for PR3 momentum integration) ───────────────────

export function useRecentCheckins(days = 14) {
  const { user, isLoading: authLoading } = useAuth();
  const isLoggedIn = Boolean(user);
  const today = getTodayDate();

  const authQuery = useQuery<DailyCheckinData[] | null>({
    queryKey: ["daily-checkins", user?.id, "recent", today, days],
    queryFn: async () => (await apiRequest("GET", `/api/daily-checkins/recent?days=${days}&date=${today}`)).json(),
    enabled: isLoggedIn,
    retry: false,
  });

  const guestQuery = useQuery<GuestDailyCheckin[]>({
    queryKey: ["guest_daily_checkins_recent", days],
    queryFn: () => getRecentGuestCheckins(days),
    enabled: !isLoggedIn && !authLoading,
    retry: false,
  });

  if (isLoggedIn) {
    return { checkins: authQuery.data ?? [], isLoading: authQuery.isLoading };
  }  return { checkins: guestQuery.data ?? [], isLoading: guestQuery.isLoading };
}
