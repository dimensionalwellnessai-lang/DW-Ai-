import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isBundledIOS } from "@/lib/bundled-ios";
import { STALE_TIME } from "@/lib/queryClient";
import { reconcileAccountCache } from "@/lib/auth-cache";

export interface AuthUser {
  id: string;
  email: string;
  username?: string;
  firstName?: string;
  systemName?: string;
  role?: "user" | "admin";
  onboardingCompleted?: boolean;
  onboardingVersion?: "v1" | "v2" | null;
  onboardingCompletedAt?: string | null;
  onboardingSource?: "new_user" | "manual_restart" | null;
  /**
   * Persisted language preference (BCP-47, e.g. "en", "pt-br"). When set,
   * the client hydrates `useLanguage()` from this value on first paint so
   * the user doesn't see English first if they've already chosen another
   * language on a different device. May be null/undefined if the user has
   * never picked a language explicitly.
   */
  language?: string | null;
  /** ISO timestamp of the last time the user was seen active. Used for lifecycle routing. */
  lastActiveAt?: string | null;
}

export interface AuthData {
  user: AuthUser;
}

/**
 * Centralized auth hook for managing user authentication state.
 * Uses React Query to fetch and cache auth data from /api/auth/me.
 */
export function useAuth() {
  const queryClient = useQueryClient();

  const { data, isLoading, isError, isFetching, error, refetch } = useQuery<AuthData | null>({
    queryKey: ["/api/auth/me"],
    retry: false,
    staleTime: STALE_TIME.AUTH,
    refetchOnWindowFocus: true,
    refetchOnReconnect: "always",
    networkMode: "always",
    queryFn: async ({ signal }): Promise<AuthData | null> => {
      if (isBundledIOS()) {
        signal.throwIfAborted();
        await reconcileAccountCache(queryClient, null);
        return null;
      }
      const response = await fetch("/api/auth/me", { credentials: "include", signal });

      if (response.status === 401) {
        signal.throwIfAborted();
        await reconcileAccountCache(queryClient, null);
        return null;
      }

      if (!response.ok) {
        throw new Error("Could not verify your session. Try again when connected.");
      }

      const session: AuthData = await response.json();
      signal.throwIfAborted();
      if (!session.user?.id) throw new Error("The server returned an invalid session.");
      await reconcileAccountCache(queryClient, session.user.id);
      return session;
    },
  });

  const invalidateAuth = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
  };

  const logout = async () => {
    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error(`Logout request failed with status ${res.status} ${res.statusText}`);
      }
      
      // Clear all previous account projections and redirect.
      await reconcileAccountCache(queryClient,null);
      queryClient.setQueryData(["/api/auth/me"], null);
      invalidateAuth();
      
      // Redirect to home
      window.location.href = "/";
    } catch (error) {
      console.error("Logout failed:", error);
      throw error;
    }
  };

  return {
    user: data?.user ?? null,
    isAuthenticated: !!data?.user,
    isLoading,
    isFetching,
    sessionUnavailable: isError,
    hasKnownSession: data !== undefined,
    error,
    refetch,
    invalidateAuth,
    logout,
  };
}
