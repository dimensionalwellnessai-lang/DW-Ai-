import { useQuery } from "@tanstack/react-query";
import { Moon } from "lucide-react";
import { JourneyLink } from "@/lib/journey-navigation";
import type { WellnessPreferencesData } from "@/lib/wellness-preferences-helpers";

export function useCosmicHomePreference(ownerId?: string) {
  return useQuery<Pick<WellnessPreferencesData, "astrologyEnabled"> | null>({
    queryKey: ["/api/wellness-preferences", ownerId],
    queryFn: async ({ signal }) => {
      const response = await fetch("/api/wellness-preferences", {
        credentials: "include",
        signal,
      });
      if (!response.ok) throw new Error("Could not load wellness preferences.");
      return response.json();
    },
    enabled: !!ownerId,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}

export function CosmicHomeShortcut({ ownerId }: { ownerId?: string }) {
  const preferences = useCosmicHomePreference(ownerId);
  if (!ownerId || !preferences.isSuccess || preferences.data?.astrologyEnabled !== true) return null;

  return (
    <JourneyLink
      href="/cosmic"
      className="flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm text-primary transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label="Cosmic Hub"
      data-testid="home-cosmic-shortcut"
    >
      <Moon className="h-4 w-4" aria-hidden="true" />
      Cosmic
    </JourneyLink>
  );
}
