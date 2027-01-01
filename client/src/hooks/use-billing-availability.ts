import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";

// A plan URL is a request to review. Only a fresh server receipt can enable checkout.
export function useBillingAvailability() {
  const { user, sessionUnavailable, isLoading } = useAuth();
  const owner = user?.id;
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  const { data, isError, isFetching, isPaused, refetch } = useQuery({
    queryKey: ["/api/billing/status", owner],
    enabled: !!owner && online && !sessionUnavailable,
    retry: false,
    refetchOnMount: "always",
    refetchOnReconnect: "always",
    queryFn: async ({ signal }) => {
      if (!owner) throw new Error("DW-PLAN-ACCOUNT");
      const res = await fetch("/api/billing/status", {
        credentials: "include",
        cache: "no-store",
        redirect: "error",
        signal,
        headers: { "X-DWAI-Owner": owner },
      });
      if (!res.ok) throw new Error("DW-PLAN-CHECK");
      const receipt = await res.json();
      if (
        !["free", "plus"].includes(receipt?.tier) ||
        typeof receipt.billingConfigured !== "boolean"
      ) {
        throw new Error("DW-PLAN-STATUS");
      }
      return receipt as {
        tier: "free" | "plus";
        periodEnd?: string | null;
        billingConfigured: boolean;
      };
    },
  });
  const status =
    owner && online && !sessionUnavailable && !isError && !isPaused && !isFetching
      ? data
      : undefined;
  const notice =
    !online || isPaused
      ? "Reconnect to check your subscription."
      : sessionUnavailable
        ? "Reopen this page when your account is available."
        : isLoading
          ? "Checking your account…"
          : !owner
            ? "Sign in to check your subscription."
            : isFetching
              ? "Checking subscription options…"
              : !status
                ? "Couldn’t verify subscription options. (DW-PLAN-CHECK)"
                : !status.billingConfigured
                  ? "Payments are unavailable here. You can keep using DW."
                  : null;
  return {
    status,
    notice,
    owner,
    billingConfigured: status?.billingConfigured === true,
    retry: isError && online && !!owner && !sessionUnavailable ? () => void refetch() : undefined,
  };
}
