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
        background: 'hsl(var(--background) / 0.94)',
        backdropFilter: 'blur(18px)',
        WebkitBackdropFilter: 'blur(18px)',
        borderTop: '1px solid hsl(var(--border) / 0.65)',
      }}
      data-testid="nav-bottom"
      aria-label="Main navigation"
    >
      <div className="mx-auto grid h-12 w-full max-w-xl grid-cols-5 items-center px-2">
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
              replace={isActive}
              className={cn(
                "relative flex min-w-0 flex-col items-center justify-center gap-1 h-12 rounded-lg transition-colors motion-reduce:transition-none",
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
              {isActive && <span aria-hidden="true" className="absolute inset-x-[32%] top-0 h-px bg-primary/60" />}
              <div className="relative">
                <item.icon
                  className={cn(
                    "size-[19px]",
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
                "whitespace-nowrap text-[10px] font-medium leading-none",
                isActive && "font-semibold"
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
