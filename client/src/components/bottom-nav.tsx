import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { BOTTOM_NAV_ITEMS } from "@/config/navigation";

const tourDataMap: Record<string, string> = {
  "/command-center": "home",
  "/my-life": "life",
  "/talk": "talk",
  "/profile": "profile",
};

export function BottomNav() {
  const [location] = useLocation();

  const { data: habits = [] } = useQuery<any[]>({
    queryKey: ["/api/habits"],
    staleTime: 60000,
  });
  const { data: onboardingProfileData } = useQuery<{ profile?: { suggestedStructure?: Array<{ status?: string }> } | null }>({
    queryKey: ["/api/onboarding/profile"],
    enabled: false,
  });

  const hasUnfinishedHabits = Array.isArray(habits) &&
    habits.some((h: any) => h.isActive !== false && !h.completedToday);
  const onboardingProfile = onboardingProfileData?.profile;
  const hasPendingSetupSuggestions = Array.isArray(onboardingProfile?.suggestedStructure) &&
    onboardingProfile.suggestedStructure.some((item) => item?.status === "pending");

  const navItems = BOTTOM_NAV_ITEMS;

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50"
      style={{
        paddingBottom: 'var(--bottom-nav-padding, 32px)',
        paddingInlineStart: 'var(--sal)',
        paddingInlineEnd: 'var(--sar)',
        background: 'hsl(var(--background) / 0.78)',
        backdropFilter: 'blur(28px) saturate(200%)',
        WebkitBackdropFilter: 'blur(28px) saturate(200%)',
        borderTop: '1px solid hsl(var(--border) / 0.35)',
        boxShadow: '0 -1px 0 rgba(255,255,255,0.025), 0 -8px 32px rgba(0,0,0,0.12)',
      }}
      data-testid="nav-bottom"
      aria-label="Main navigation"
    >
      <div className="flex items-center justify-around h-12 w-full max-w-xl mx-auto px-2">
        {navItems.map((item) => {
          const allPaths = [item.path, ...(item.aliases ?? [])];
          const isActive = allPaths.some(
            (p) => p && (location === p || (p !== "/" && location.startsWith(p + "/")))
          );
          const tourAttr = item.path ? tourDataMap[item.path] : undefined;
          const showAttentionDot =
            item.id === "shortcuts" &&
            !isActive &&
            (hasUnfinishedHabits || hasPendingSetupSuggestions);
          const attentionLabel = !showAttentionDot
            ? null
            : hasUnfinishedHabits && hasPendingSetupSuggestions
              ? "Habits and setup suggestions need attention"
              : hasUnfinishedHabits
                ? "Habits need attention"
                : "Setup suggestions are waiting";
          const accessibleLabel = item.id === "talk" ? "Talk to D W" : item.label;

          return (
            <Link
              key={item.id}
              href={item.path}
              className={cn(
                "flex flex-col items-center justify-center flex-1 min-w-0 h-12 rounded-xl transition-all duration-200 relative",
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              )}
              data-testid={`nav-${item.id}`}
              aria-label={attentionLabel ? `${accessibleLabel}, ${attentionLabel}` : accessibleLabel}
              aria-current={isActive ? "page" : undefined}
              {...(tourAttr && { "data-tour": tourAttr })}
            >
              <div
                className={cn(
                  "relative p-1.5 rounded-xl transition-all duration-200",
                  isActive && "bg-primary/12 shadow-sm"
                )}
                style={isActive ? {
                  boxShadow: '0 0 12px hsl(var(--primary) / 0.25)',
                } : undefined}
              >
                <item.icon
                  className={cn(
                    "h-[19px] w-[19px] transition-all duration-200",
                    isActive && "scale-110"
                  )}
                  aria-hidden="true"
                  strokeWidth={isActive ? 2.2 : 1.8}
                />
                {showAttentionDot && (
                  <span
                    className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-orange-500 border-2 border-background"
                    aria-hidden="true"
                  />
                )}
              </div>
              <span className={cn(
                "text-[10px] font-medium mt-0.5 transition-all tracking-tight whitespace-nowrap leading-none",
                isActive ? "font-semibold text-primary opacity-100" : "opacity-70"
              )}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
