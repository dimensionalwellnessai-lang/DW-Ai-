import { useLocation } from "wouter";
import { JourneyLink as Link } from "@/lib/journey-navigation";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { SwipeableDrawer } from "@/components/swipeable-drawer";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { APP_VERSION } from "@/lib/routes";
import { useTutorial } from "@/contexts/tutorial-context";
import { useAuth } from "@/hooks/use-auth";
import { getRecentPages, addRecentPage } from "@/lib/recent-pages";
import {
  Calendar,
  ChevronDown,
  Clock,
  Home,
  Import,
  Map,
  MessageCircle,
  Compass,
  Settings,
  Moon,
} from "lucide-react";
import {
  BOTTOM_NAV_ITEMS,
  NAV_SECTIONS,
  SETTINGS_ITEMS,
  DIM_COLORS,
  type NavMenuItem,
} from "@/config/navigation";

interface MenuItem extends NavMenuItem {
  isDWEntry?: boolean;
}

interface MenuSection {
  title?: string;
  collapsible?: boolean;
  dimensionKey?: string;
  items: MenuItem[];
  dwContextLabel?: string;
}

const PRIMARY_MENU_ITEMS: MenuItem[] = [
  { id: "command-center", name: "Today", path: "/command-center", icon: Home },
  { id: "talk", name: "Talk to DW", path: "/talk", icon: MessageCircle },
  { id: "my-life", name: "My Life", path: "/my-life", icon: Map },
  { id: "calendar", name: "Calendar", path: "/calendar", icon: Calendar },
  { id: "explore", name: "Explore", path: "/feed", icon: Compass },
  { id: "smart-import", name: "Smart Import", path: "/life-system-import", icon: Import },
];

const MENU_SECTIONS: MenuSection[] = [
  { title: "Main screens", collapsible: true, items: PRIMARY_MENU_ITEMS },
  ...NAV_SECTIONS.map((section): MenuSection => ({
    title: section.title,
    collapsible: true,
    dimensionKey: section.dimensionKey,
    dwContextLabel: section.dwContextLabel,
    items: section.items,
  })),
  {
    title: "Help, tools and privacy",
    collapsible: true,
    items: SETTINGS_ITEMS.filter(item => item.id !== "settings"),
  },
];

interface SharedMenuProps {
  open: boolean;
  onClose: () => void;
  elevated?: boolean;
}

export function SharedMenu({ open, onClose, elevated }: SharedMenuProps) {
  const { state: tutorialState, requiresMenuOpen } = useTutorial();
  const [expandedSections, setExpandedSections] = React.useState<Set<string>>(new Set());
  const { user, logout } = useAuth();
  const [, navigate] = useLocation();

  const recentPages = React.useMemo(() => getRecentPages(user?.id).slice(0, 3), [open, user?.id]);

  const toggleSection = (title: string) => {
    setExpandedSections(prev => {
      const next = new Set(prev);
      if (next.has(title)) {
        next.delete(title);
      } else {
        next.add(title);
      }
      return next;
    });
  };

  const handleDWContextClick = (dimensionLabel: string) => {
    onClose();
    navigate(`/talk?context=dimension:${encodeURIComponent(dimensionLabel)}`);
  };

  const renderMenuItem = (item: MenuItem, iconClassName = "text-muted-foreground") => {
    const Icon = item.icon;
    return (
      <Link
        key={item.id}
        href={item.path}
        className="flex min-h-11 w-full items-center gap-3 rounded-lg p-2.5 text-left transition-colors hover-elevate"
        onClick={() => {
          addRecentPage({ id: item.id, name: item.name, path: item.path }, user?.id);
          onClose();
        }}
        data-testid={`menu-item-${item.id}`}
      >
        <Icon className={`h-4 w-4 shrink-0 ${iconClassName}`} aria-hidden="true" />
        <span className="text-sm text-foreground">{item.name}</span>
      </Link>
    );
  };

  return (
    <SwipeableDrawer 
      open={open} 
      onClose={onClose} 
      title="Menu"
      elevated={elevated || (tutorialState.isActive && requiresMenuOpen)}
    >
      {user && (
        <div className="mb-4 pb-3 border-b">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
              <span className="text-lg font-semibold text-primary">
                {(user.firstName?.[0] || user.systemName?.[0] || user.username?.[0] || user.email?.[0] || 'U').toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-foreground font-medium truncate">{user.firstName || user.systemName || user.username || user.email}</p>
            </div>
          </div>
        </div>
      )}
      
      <nav aria-label="Features and settings" className="space-y-1 flex-1 overflow-y-auto min-h-0">
        <Link href="/talk?chats=1" onClick={onClose} className="flex gap-3 items-center p-3"><MessageCircle size={18}/>Chats</Link>
        <Link href="/dimensions" onClick={onClose} className="flex gap-3 items-center p-3"><Compass size={18}/>Explore all 8 dimensions</Link>
        <Link href="/home/tools" onClick={onClose} className="flex gap-3 items-center p-3"><Map size={18}/>Tools & check-ins</Link>
        {recentPages.length > 0 && (
          <div className="mb-4">
            <div className="px-2 py-2 text-xs font-medium text-muted-foreground flex items-center gap-2">
              <Clock className="h-3 w-3" />
              Recently visited
            </div>
            <div className="space-y-1">
              {recentPages.filter((page,i,all)=>i===all.findIndex(p=>p.path===page.path)).map((page) => (
                <Link
                  key={page.path}
                  href={page.path}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg p-2.5 text-left transition-colors hover-elevate"
                  onClick={onClose}
                >
                  <span className="text-sm text-foreground">{page.name}</span>
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="mb-2 border-b border-border/60 pb-2">
          {renderMenuItem({ id:"settings", name:"Settings", path:"/settings", icon:Settings })}
          {renderMenuItem({ id:"quiet-mode", name:"Support and quiet mode", path:"/my-plan?view=support", icon:Moon })}
        </div>
        {MENU_SECTIONS.map((section, sectionIndex) => (
          <div key={sectionIndex}>
            {section.title && section.collapsible ? (
              <Collapsible
                open={expandedSections.has(section.title)}
                onOpenChange={() => section.title && toggleSection(section.title)}
              >
                <CollapsibleTrigger className="flex min-h-11 w-full items-center justify-between px-2 text-sm font-medium hover:text-foreground transition-colors">
                  <span className={section.dimensionKey ? DIM_COLORS[section.dimensionKey] : "text-muted-foreground"}>
                    {section.title}
                  </span>
                  <ChevronDown className={`h-3 w-3 text-muted-foreground transition-transform ${section.title && expandedSections.has(section.title) ? 'rotate-180' : ''}`} />
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="space-y-1 mt-1">
                    {section.items.map((item) =>
                      renderMenuItem(
                        item,
                        item.dimension ? DIM_COLORS[item.dimension] : "text-muted-foreground",
                      ),
                    )}
                    {section.dwContextLabel && (
                      <button type="button"
                        className="flex min-h-11 w-full items-center gap-2 px-2.5 py-2 rounded-lg text-left transition-colors hover:bg-primary/5"
                        onClick={() => handleDWContextClick(section.dwContextLabel!)}
                        data-testid={`menu-dw-${section.dimensionKey}`}
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-primary/60 shrink-0" />
                        <span className="text-xs text-primary/70 font-medium">
                          Ask DW about {section.dwContextLabel}
                        </span>
                      </button>
                    )}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            ) : (
              <>
                {section.title && (
                  <div className="px-2 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mt-4">
                    {section.title}
                  </div>
                )}
                <div className="space-y-1">
                  {section.items.map((item) => {
                    const isBottomNavItem = BOTTOM_NAV_ITEMS.some((navItem) => navItem.id === item.id);
                    const iconClassName = isBottomNavItem ? "text-foreground" : "text-muted-foreground";
                    return renderMenuItem(item, iconClassName);
                  })}
                </div>
              </>
            )}
          </div>
        ))}
      </nav>
      
      <div className="pt-4 space-y-2 border-t mt-4">
        {user ? (
          <Button 
            variant="outline" 
            className="w-full" 
            size="sm" 
            onClick={async () => {
              await logout();
              onClose();
            }}
            data-testid="button-signout"
          >
            Sign out
          </Button>
        ) : (
          <Button asChild className="w-full" size="sm">
            <Link href="/login" data-testid="button-signup" onClick={onClose}>Sign in or create an account</Link>
          </Button>
        )}
      </div>
      <div className="pt-4 text-center">
        <p className="text-xs text-muted-foreground">v{APP_VERSION}</p>
      </div>
    </SwipeableDrawer>
  );
}
