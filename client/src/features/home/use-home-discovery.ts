import { useEffect, useState, useSyncExternalStore } from "react";
import { onlineManager, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useLearningPreferences } from "@/hooks/use-learning-preferences";
import { apiRequest } from "@/lib/queryClient";
import {
  discoveryInteractionType, getDiscoveryGuide, isDiscoveryApproach, isDiscoveryFocus, recommendHomeDiscovery,
  type DiscoveryApproach, type DiscoveryFocus, type HomeDiscoveryItem,
} from "@shared/home-discovery";

interface DiscoveryDeviceState {
  focus: DiscoveryFocus;
  dismissedIds: string[];
  // Preserve older format records until the shared preference is explicitly saved.
  approach?: DiscoveryApproach;
}

const defaultDeviceState: DiscoveryDeviceState = { focus: "balanced", dismissedIds: [] };
const deviceKey = (scope: string) => "dw:home-discovery:v1:" + scope;
const interactionsPath = "/api/feed/interactions";
const online = () => onlineManager.isOnline();
const subscribeOnline = (listener: () => void) => onlineManager.subscribe(listener);

function readDeviceState(scope: string): DiscoveryDeviceState {
  try {
    const stored = JSON.parse(window.localStorage.getItem(deviceKey(scope)) ?? "null");
    return {
      focus: isDiscoveryFocus(stored?.focus) ? stored.focus : "balanced",
      approach: isDiscoveryApproach(stored?.approach) ? stored.approach : undefined,
      dismissedIds: Array.isArray(stored?.dismissedIds)
        ? stored.dismissedIds.filter((id: unknown): id is string => typeof id === "string" && !!getDiscoveryGuide(id)) : [],
    };
  } catch {
    return defaultDeviceState;
  }
}

function writeDeviceState(scope: string, state: DiscoveryDeviceState): boolean {
  try {
    window.localStorage.setItem(deviceKey(scope), JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function useHomeDiscovery() {
  const { user, hasKnownSession, sessionUnavailable, refetch: refetchSession } = useAuth();
  const learning = useLearningPreferences();
  const owner = user?.id;
  const scope = hasKnownSession ? owner ? `owner:${owner}` : "guest" : undefined;
  const offline = !useSyncExternalStore(subscribeOnline, online, () => true);
  const client = useQueryClient();
  const [snapshot, setSnapshot] = useState<{ scope: string; state: DiscoveryDeviceState }>();
  const [localError, setLocalError] = useState<{ scope: string; message: string }>();
  const device = !scope ? defaultDeviceState : snapshot?.scope === scope ? snapshot.state : readDeviceState(scope);

  useEffect(() => {
    if (!scope) return;
    const onStorage = (event: StorageEvent) => {
      if (event.key === deviceKey(scope) || event.key === null) setSnapshot({ scope, state: readDeviceState(scope) });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [scope]);

  const queryKey = [interactionsPath, discoveryInteractionType, owner] as const;
  const dismissals = useQuery<string[]>({
    queryKey,
    enabled: !!scope && !!owner && !offline,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnReconnect: "always",
    queryFn: async () => {
      const params = new URLSearchParams({ scope: discoveryInteractionType, expectedOwner: owner! });
      const response = await apiRequest("GET", interactionsPath + "?" + params);
      const receipt = await response.json();
      if (receipt?.ownerId !== owner || !Array.isArray(receipt.dismissedIds) ||
        !receipt.dismissedIds.every((id: unknown) => typeof id === "string")) throw new Error("Discovery preferences were not confirmed.");
      return receipt.dismissedIds;
    },
  });

  const dismissal = useMutation({
    networkMode: "always",
    mutationFn: async ({ item, ownerAtClick }: { item: HomeDiscoveryItem; ownerAtClick: string }) => {
      const response = await apiRequest("POST", interactionsPath, {
        expectedOwner: ownerAtClick,
        contentType: discoveryInteractionType,
        contentId: item.id,
        contentTitle: item.title,
        contentUrl: item.href,
        action: "hide",
      });
      const receipt = await response.json();
      if (receipt?.ownerId !== ownerAtClick || receipt.dismissedId !== item.id) throw new Error("Discovery dismissal was not confirmed.");
      return item.id;
    },
    onSuccess: async (id, { ownerAtClick }) => {
      const key = [interactionsPath, discoveryInteractionType, ownerAtClick];
      await client.cancelQueries({ queryKey: key, exact: true });
      client.setQueryData<string[]>(key, previous => [...new Set([...(previous ?? []), id])]);
      void client.invalidateQueries({ queryKey: key, exact: true });
    },
    onError: (_, { ownerAtClick }) => setLocalError({ scope: `owner:${ownerAtClick}`, message: "Couldn’t confirm that dismissal. Try again." }),
  });

  const ready = !!scope && (!owner || (!offline && dismissals.data !== undefined));
  const error = localError && localError.scope === scope ? localError.message
    : sessionUnavailable && !hasKnownSession ? "Couldn’t check your Discovery session."
    : dismissals.isError ? "Couldn’t load your Discovery preferences." : learning.error;

  function saveDevice(update: (current: DiscoveryDeviceState) => DiscoveryDeviceState) {
    if (!scope) return;
    const state = update(readDeviceState(scope));
    if (!writeDeviceState(scope, state)) {
      setLocalError({ scope, message: "Couldn’t save Discovery preferences on this device." });
      return;
    }
    setLocalError(undefined);
    setSnapshot({ scope, state });
  }

  return {
    items: ready ? recommendHomeDiscovery(device.focus, owner ? dismissals.data ?? [] : device.dismissedIds, learning.preferences.format) : [],
    ready,
    error,
    offline,
    focus: device.focus,
    setFocus: (focus: DiscoveryFocus) => saveDevice(current => ({ ...current, focus })),
    approach: learning.preferences.format,
    setApproach: (approach: DiscoveryApproach) => learning.setPreferences({ format: approach }),
    dismiss: (item: HomeDiscoveryItem) => {
      if (!ready || !getDiscoveryGuide(item.id) || dismissal.isPending) return;
      if (owner) {
        setLocalError(undefined);
        dismissal.mutate({ item, ownerAtClick: owner });
      } else {
        saveDevice(current => ({ ...current, dismissedIds: [...new Set([...current.dismissedIds, item.id])] }));
      }
    },
    recheck: () => {
      setLocalError(undefined);
      if (!hasKnownSession) void refetchSession();
      else if (owner) void dismissals.refetch();
      else setSnapshot({ scope: "guest", state: readDeviceState("guest") });
    },
    pendingId: dismissal.isPending && dismissal.variables?.ownerAtClick === owner ? dismissal.variables?.item.id ?? null : null,
  };
}
