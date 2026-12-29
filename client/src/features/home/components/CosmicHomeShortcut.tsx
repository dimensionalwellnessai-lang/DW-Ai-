import { useQuery } from "@tanstack/react-query";
import { Moon } from "lucide-react";
import { Link } from "wouter";
import type { WellnessPreferencesData } from "@/lib/wellness-preferences-helpers";

export function CosmicHomeShortcut({ ownerId }: { ownerId?: string }) {
  const preferences = useQuery<Pick<WellnessPreferencesData, "astrologyEnabled"> | null>({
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

  if (!ownerId || !preferences.isSuccess || preferences.data?.astrologyEnabled !== true) return null;

  return (
    <Link
      href="/cosmic"
      className="mx-auto flex min-h-11 w-fit items-center gap-2 rounded-full px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      data-testid="home-cosmic-shortcut"
    >
      <Moon className="h-4 w-4" aria-hidden="true" />
      Cosmic Hub
    </Link>
  );
}
