import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

export function useBodyScanAvailability(enabled: boolean) {
  return useQuery({
    queryKey: ["/api/body-scan/availability"],
    queryFn: async (): Promise<{ available: boolean }> => (await apiRequest("GET", "/api/body-scan/availability")).json(),
    enabled,
    retry: false,
    staleTime: 60_000,
  });
}
