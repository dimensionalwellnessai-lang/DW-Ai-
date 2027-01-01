import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { CycleAgendaView, CycleSnapshot } from "@shared/operating-cycle";
import type { ExecutionSummary } from "@shared/execution";
import type { TransitionView } from "@shared/transitions";
import type { JourneyView } from "@shared/transformation";
import type { TogetherWorkspaceState } from "@shared/together";

export const deviceTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
const read = async <T,>(url: string): Promise<T> => (await apiRequest("GET", url)).json();

export function useScheduleAgenda(owner: string | undefined, date: string, days = 1, timezone = deviceTimezone()) {
  const query = new URLSearchParams({ date, timezone, days: String(days) });
  return useQuery<CycleAgendaView>({
    queryKey: ["/api/operating-cycle", "agenda", owner, date, days, timezone],
    queryFn: () => read("/api/operating-cycle/agenda?" + query),
    enabled: Boolean(owner), staleTime: 15_000, retry: false,
  });
}

/** These are the existing cache keys and APIs, not a new data store.
 * Owner IDs are explicit; invalidate by the existing endpoint prefixes. */
export function useOperatingCycle(owner: string | undefined, timezone = deviceTimezone()) {
  return useQuery<CycleSnapshot>({
    queryKey: ["/api/operating-cycle", owner, timezone],
    queryFn: () => read("/api/operating-cycle?timezone="+encodeURIComponent(timezone)),
    enabled: !!owner, refetchInterval: 60_000, refetchOnWindowFocus: true, retry: false, staleTime: 15_000,
  });
}
export function useExecutionSummary(owner: string | undefined) {
  return useQuery<ExecutionSummary>({
    queryKey: ["/api/execution","summary",owner],
    queryFn: () => read("/api/execution/summary"), enabled: !!owner,
    refetchInterval: 60_000, refetchOnWindowFocus: true, retry: false, staleTime: 15_000,
  });
}
export function useTransitionProjection(owner: string | undefined) {
  return useQuery<TransitionView>({
    queryKey:["/api/transitions",owner || ""], queryFn:()=>read("/api/transitions"),
    enabled:!!owner, staleTime:15_000,refetchInterval:60_000,refetchOnWindowFocus:true,retry:false,
  });
}
export function useJourneyProjection(owner: string | undefined) {
  return useQuery<JourneyView|null>({
    queryKey:["/api/transformation",owner], queryFn:()=>read("/api/transformation"),
    enabled:!!owner,staleTime:30_000,refetchOnWindowFocus:true,retry:false,
  });
}
export function useTogetherProjection(owner: string | undefined) {
  return useQuery<TogetherWorkspaceState>({
    queryKey:["/api/life-os/together",owner],queryFn:()=>read("/api/life-os/together"),
    enabled:!!owner,staleTime:15_000,refetchInterval:60_000,refetchOnWindowFocus:true,retry:false,
  });
}
