import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { cosmicStorageKey } from "@/lib/cosmic-profile-storage";
import { apiRequest } from "@/lib/queryClient";
import { DEFAULT_COSMIC_CONSENT, resolveCosmicGuidanceConsent, type CosmicConsent } from "@shared/cosmic-guidance";

export type { CosmicConsent } from "@shared/cosmic-guidance";

const CONSENT_ENDPOINT = "/api/cosmic/consent";
export const COSMIC_CONSENT_KEY = cosmicStorageKey("dw_cosmic_consent", null);

/** Guest preferences never inherit the previous shared browser record. */
export function getCosmicConsent(): CosmicConsent {
  try {
    return resolveCosmicGuidanceConsent(undefined, JSON.parse(localStorage.getItem(COSMIC_CONSENT_KEY) ?? "null"));
  } catch {
    return DEFAULT_COSMIC_CONSENT;
  }
}

export function useCosmicConsent() {
  const { user, isLoading: authLoading } = useAuth();
  const ownerId = user?.id;
  const queryClient = useQueryClient();
  const [guestConsent, setGuestConsent] = useState(getCosmicConsent);
  const preferences = useQuery<CosmicConsent>({
    queryKey: [CONSENT_ENDPOINT, ownerId],
    enabled: !authLoading && !!ownerId,
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: true,
    queryFn: async ({ signal }) => {
      const response = await fetch(CONSENT_ENDPOINT, { credentials: "include", signal });
      if (!response.ok) throw new Error("Could not load Cosmic guidance preferences.");
      return resolveCosmicGuidanceConsent(undefined, await response.json());
    },
  });
  const save = useMutation({
    mutationFn: async (change: { ownerId: string; key: keyof CosmicConsent; value: boolean }) => {
      const response = await apiRequest("PATCH", CONSENT_ENDPOINT, { [change.key]: change.value });
      return resolveCosmicGuidanceConsent(undefined, await response.json());
    },
    onMutate: async change => {
      await queryClient.cancelQueries({ queryKey: [CONSENT_ENDPOINT, change.ownerId], exact: true });
    },
    onSuccess: (data, change) => {
      queryClient.setQueryData([CONSENT_ENDPOINT, change.ownerId], data);
      void queryClient.invalidateQueries({ queryKey: ["/api/wellness-preferences"] });
    },
  });

  const update = async (key: keyof CosmicConsent, value: boolean) => {
    if (authLoading) return;
    if (ownerId) {
      await save.mutateAsync({ ownerId, key, value });
      return;
    }
    const next = { ...getCosmicConsent(), [key]: value };
    localStorage.setItem(COSMIC_CONSENT_KEY, JSON.stringify(next));
    setGuestConsent(next);
  };

  return {
    consent: authLoading ? DEFAULT_COSMIC_CONSENT : ownerId
      ? (preferences.isSuccess ? preferences.data : DEFAULT_COSMIC_CONSENT)
      : guestConsent,
    update,
    unavailable: !!ownerId && preferences.isError,
    waitingForConnection: !!ownerId && preferences.fetchStatus === "paused",
    checking: authLoading || (!!ownerId && preferences.isFetching),
    retry: () => preferences.refetch(),
    disabled: authLoading || (!!ownerId && (!preferences.isSuccess || save.isPending)),
  };
}
