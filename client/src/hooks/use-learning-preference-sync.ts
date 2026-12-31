import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import {
  isLearningChoices, learningPreferenceSyncPath, type LearningChoices, type LearningPreferenceSync, type LearningSyncAction,
} from "@shared/learning-preferences";

const syncKey = (ownerId?: string) => [learningPreferenceSyncPath, ownerId] as const;

function readReceipt(value: unknown, expectedOwner: string): LearningPreferenceSync {
  const response = value as Partial<LearningPreferenceSync> | null;
  if (response?.ownerId !== expectedOwner || typeof response.revision !== "number" ||
    !Number.isSafeInteger(response.revision) || response.revision < 0 ||
    (response.choices !== null && (!response.revision || !isLearningChoices(response.choices)))) {
    throw new Error("Learning preference sync was not confirmed.");
  }
  return { ownerId: expectedOwner, revision: response.revision, choices: response.choices };
}

interface SyncRequest {
  expectedOwner: string;
  revision: number;
  command: LearningSyncAction;
  keepLocally?: LearningChoices;
}

export function useLearningPreferenceSync(ownerId: string | undefined, saveLocally: (ownerId: string, choices: LearningChoices) => void) {
  const client = useQueryClient();
  const state = useQuery({
    queryKey: syncKey(ownerId),
    enabled: !!ownerId,
    staleTime: 30_000,
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
    queryFn: async ({ queryKey }) => {
      const owner = queryKey[1]!;
      const query = new URLSearchParams({ expectedOwner: owner });
      const response = await apiRequest("GET", learningPreferenceSyncPath + "?" + query);
      return readReceipt(await response.json(), owner);
    },
  });
  const write = useMutation({
    networkMode: "always",
    mutationFn: async ({ command, expectedOwner, revision }: SyncRequest) => {
      const response = await apiRequest("PUT", learningPreferenceSyncPath, { ...command, expectedOwner, revision });
      const confirmed = readReceipt(await response.json(), expectedOwner);
      const expected = command.action === "disable" ? null : command.choices;
      const choices = confirmed.choices;
      if (confirmed.revision !== revision + 1 || choices?.format !== expected?.format ||
        choices?.pace !== expected?.pace || choices?.depth !== expected?.depth) {
        throw new Error("Learning preference sync was not confirmed.");
      }
      return confirmed;
    },
    onSuccess: async (receipt, { expectedOwner, keepLocally }) => {
      const key = syncKey(expectedOwner);
      await client.cancelQueries({ queryKey: key, exact: true });
      if (keepLocally) saveLocally(expectedOwner, keepLocally);
      client.setQueryData<LearningPreferenceSync>(key, current => current && current.revision > receipt.revision ? current : receipt);
    },
    onError: (_, { expectedOwner }) => {
      void client.invalidateQueries({ queryKey: syncKey(expectedOwner), exact: true });
    },
  });

  const choices = state.data?.choices ?? null;
  const ownedMutation = !!ownerId && write.variables?.expectedOwner === ownerId;
  const pending = ownedMutation && write.isPending;
  const ready = ownerId !== undefined && state.data !== undefined;
  const checking = !!ownerId && !ready && state.fetchStatus === "fetching";
  const error = ownedMutation && write.isError ? "Couldn’t confirm the change. Check your connection or reload the account choices and try again."
    : state.isError ? "Couldn’t check account sync. Try again when connected." : null;

  function change(command: LearningSyncAction) {
    if (!ownerId || !state.data || pending) return false;
    if (command.action === "enable" ? choices !== null : choices === null) return false;
    write.mutate({ expectedOwner: ownerId, revision: state.data.revision, command,
      keepLocally: command.action === "disable" ? choices ?? undefined : undefined });
    return true;
  }

  return {
    available: !!ownerId, ready, checking, enabled: choices !== null, pending, error, choices, change,
    recheck: () => {
      if (!ownerId) return;
      if (!pending) write.reset();
      void state.refetch();
    },
  };
}
