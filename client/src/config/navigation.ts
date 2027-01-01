import {
  BookOpen,
  Target,
  CheckSquare,
  Dumbbell,
  Utensils,
  Heart,
  Feather,
  Sparkles,
  Wallet,
  Search,
  Award,
  RefreshCw,
  BarChart3,
  CheckCircle2,
  FileText,
  Settings,
  Map,
  MessageSquare,
  MessageCircle,
  Lock,
  Calendar,
  Clock,
  LayoutDashboard,
  BarChart2,
  Activity,
  Brain,
  Sun,
  Users,
  Heart as HeartIcon,
  Handshake,
  Compass,
  Wrench,
  Home,
  Moon,
  Layers,
  Orbit,
  type LucideIcon,
} from "lucide-react";

/**
 * Single source of truth for the app's navigation surfaces.
 *
 * Consumed by:
 * - bottom-nav.tsx        (BOTTOM_NAV_ITEMS)
 * - hamburger-menu.tsx    (NAV_SECTIONS, SETTINGS_ITEMS)
 * - shared-menu.tsx       (NAV_SECTIONS, SETTINGS_ITEMS)
 * - home/command-center-orbit.tsx (ORBIT_MODULES)
 *
 * Approved shell: Calendar, My Life, Home, DW, Explore.
 */

export interface NavMenuItem {
  id: string;
  name: string;
  path: string;
  icon: LucideIcon;
  dimension?: string;
}

export interface NavSection {
  title: string;
  dimensionKey?: string;
  dwContextLabel?: string;
  items: NavMenuItem[];
}

/** Dimension icon colors, keyed by dimensionKey. */
export const DIM_COLORS: Record<string, string> = {
  body: "text-green-500",
  mind: "text-blue-500",
  time: "text-amber-500",
  purpose: "text-violet-500",
  money: "text-emerald-500",
  people: "text-pink-500",
  environment: "text-cyan-500",
  identity: "text-indigo-500",
};

/**
 * The dimension section tree. Every path below is verified to exist in
 * client/src/App.tsx.
 */
export const NAV_SECTIONS: NavSection[] = [
  {
    title: "BODY",
    dimensionKey: "body",
    dwContextLabel: "Body",
    items: [
      { id: "workout", name: "Workout", path: "/workout", icon: Dumbbell, dimension: "body" },
      { id: "workout-analytics", name: "Workout Analytics", path: "/workout/analytics", icon: BarChart2, dimension: "body" },
      { id: "health-data", name: "Health Data", path: "/health-data", icon: Activity, dimension: "body" },
      { id: "wearable-manager", name: "Wearables & Screen Time", path: "/wearable-manager", icon: Activity, dimension: "body" },
      { id: "meal-prep", name: "Meal Prep", path: "/meal-prep", icon: Utensils, dimension: "body" },
      { id: "shopping-list", name: "Shopping List", path: "/shopping-list", icon: CheckSquare, dimension: "body" },
      { id: "body-scan", name: "Body Scan", path: "/body-scan", icon: RefreshCw, dimension: "body" },
    ],
  },
  {
    title: "MIND",
    dimensionKey: "mind",
    dwContextLabel: "Mind",
    items: [
      { id: "meditation", name: "Meditation", path: "/spiritual", icon: Heart, dimension: "mind" },
      { id: "journal", name: "Journal", path: "/journal", icon: Feather, dimension: "mind" },
      { id: "insights", name: "Insights", path: "/insights", icon: Brain, dimension: "mind" },
      { id: "tracking", name: "Tracking", path: "/tracking", icon: BarChart3, dimension: "mind" },
      { id: "mood", name: "Mood", path: "/mood-tracker", icon: Sun, dimension: "mind" },
      { id: "browse", name: "Browse", path: "/feed", icon: Search, dimension: "mind" },
      { id: "library", name: "Library", path: "/library", icon: BookOpen, dimension: "mind" },
    ],
  },
  {
    title: "TIME",
    dimensionKey: "time",
    dwContextLabel: "Time",
    items: [
      { id: "calendar-full", name: "Calendar", path: "/calendar", icon: Calendar, dimension: "time" },
      { id: "daily-schedule", name: "Daily Schedule", path: "/daily-schedule", icon: Clock, dimension: "time" },
      { id: "routines", name: "Routines", path: "/routines", icon: FileText, dimension: "time" },
      { id: "tasks", name: "Tasks", path: "/tasks", icon: CheckSquare, dimension: "time" },
      { id: "weekly-review", name: "Weekly Review", path: "/weekly-review", icon: RefreshCw, dimension: "time" },
      { id: "smart-import", name: "Smart Import", path: "/life-system-import", icon: Sparkles, dimension: "time" },
    ],
  },
  {
    title: "PLAN & IDENTITY",
    dimensionKey: "identity",
    dwContextLabel: "Plan and identity",
    items: [
      { id: "master-life-plan", name: "Master Life Plan", path: "/my-life", icon: Layers, dimension: "identity" },
      { id: "my-plan", name: "My Plan", path: "/my-plan", icon: LayoutDashboard, dimension: "identity" },
      { id: "goals", name: "Goals", path: "/goals", icon: Target, dimension: "identity" },
      { id: "challenges", name: "Challenges", path: "/challenges", icon: Award, dimension: "identity" },
      { id: "habits", name: "Habits", path: "/habits", icon: CheckSquare, dimension: "identity" },
      { id: "life-blueprint", name: "Life Blueprint", path: "/life-blueprint", icon: BookOpen, dimension: "identity" },
      { id: "cosmic", name: "Cosmic Hub", path: "/cosmic", icon: Sparkles, dimension: "identity" },
    ],
  },
  {
    title: "MONEY",
    dimensionKey: "money",
    dwContextLabel: "Money",
    items: [
      { id: "finances", name: "Finances", path: "/finances", icon: Wallet, dimension: "money" },
    ],
  },
  {
    title: "PEOPLE",
    dimensionKey: "people",
    dwContextLabel: "People",
    items: [
      { id: "community", name: "Community", path: "/community", icon: Users, dimension: "people" },
      { id: "relationships", name: "Relationships", path: "/relationships", icon: HeartIcon, dimension: "people" },
      { id: "accountability", name: "Accountability", path: "/accountability", icon: Handshake, dimension: "people" },
    ],
  },
];

/**
 * Settings / utility menu items. Guidance and Tools live here so they remain
 * reachable after leaving the bottom nav.
 */
export const SETTINGS_ITEMS: NavMenuItem[] = [
  { id: "guidance", name: "Guidance", path: "/guidance", icon: Compass },
  { id: "tools", name: "Tools", path: "/tools", icon: Wrench },
  { id: "progress", name: "My Progress", path: "/profile/progress", icon: BarChart3 },
  { id: "settings", name: "Settings", path: "/settings", icon: Settings },
  { id: "app-tour", name: "App Tour", path: "/app-tour", icon: Map },
  { id: "feedback", name: "Feedback", path: "/feedback", icon: MessageSquare },
  { id: "privacy", name: "Privacy & Terms", path: "/privacy-terms", icon: Lock },
];

export interface BottomNavItem {
  id: string;
  path: string;
  icon: LucideIcon;
  label: string;
  /** Destination paths reached after router redirects from `path`. */
  aliases?: string[];
}

/** Bottom navigation tabs. Labels use canonical names. */
export const BOTTOM_NAV_ITEMS: BottomNavItem[] = [
  { id: "calendar", path: "/calendar", icon: Calendar, label: "Calendar", aliases: ["/daily-schedule", "/week-schedule"] },
  { id: "shortcuts", path: "/my-life", icon: Layers, label: "My Life", aliases: ["/zones", "/my-plan", "/life-blueprint", "/life-system", "/goals", "/projects", "/plans", "/systems", "/routines"] },
  { id: "dashboard", path: "/command-center", icon: Orbit, label: "Home", aliases: ["/today", "/home"] },
  { id: "talk", path: "/talk", icon: MessageCircle, label: "DW", aliases: ["/chat"] },
  { id: "explore", path: "/feed", icon: Compass, label: "Explore", aliases: ["/browse"] },
];

export interface OrbitModule {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  color: string;
  bg: string;
}

/** The orbit is navigation, not a new persisted dimension taxonomy. */
export const ORBIT_MODULES: OrbitModule[] = [
  { id: "time", label: "My Time", href: "/my-life?view=areas&area=time", icon: Clock, color: "text-amber-500", bg: "bg-amber-500/10" },
  { id: "mind", label: "My Mind", href: "/my-life?view=areas&area=mind", icon: Brain, color: "text-violet-500", bg: "bg-violet-500/10" },
  { id: "purpose", label: "My Purpose", href: "/my-life?view=areas&area=purpose", icon: Target, color: "text-rose-500", bg: "bg-rose-500/10" },
  { id: "body", label: "My Body", href: "/my-life?view=areas&area=body", icon: Heart, color: "text-emerald-500", bg: "bg-emerald-500/10" },
  { id: "habits", label: "My Habits", href: "/my-life?view=areas&area=habits", icon: CheckCircle2, color: "text-cyan-500", bg: "bg-cyan-500/10" },
  { id: "becoming", label: "Becoming Me", href: "/my-plan?view=learning", icon: Sparkles, color: "text-violet-500", bg: "bg-violet-500/10" },
  { id: "story", label: "My Story", href: "/my-life?view=areas&area=story", icon: Feather, color: "text-sky-500", bg: "bg-sky-500/10" },
  { id: "identity", label: "My Identity", href: "/my-life?view=areas&area=identity", icon: Compass, color: "text-indigo-500", bg: "bg-indigo-500/10" },
  { id: "world", label: "My World", href: "/my-life?view=areas&area=world", icon: Users, color: "text-pink-500", bg: "bg-pink-500/10" },
];

export type LifeDestination = { label: string; href: string };
const links = (...pairs: [string, string][]): LifeDestination[] =>
  pairs.map(([label, href]) => ({ label, href }));

/** Links into existing capabilities, keeping the original entities authoritative. */
export const LIFE_AREA_LINKS: Record<string, LifeDestination[]> = {
  time: links(["Calendar agenda", "/calendar?view=agenda"], ["Life plan schedule", "/my-plan?view=agenda"], ["Routines", "/my-plan?view=routines"], ["Tasks", "/tasks"], ["Weekly review", "/weekly-review"]),
  mind: links(["Mood", "/mood-tracker"], ["Insights", "/insights"], ["Spiritual practice", "/spiritual"], ["Recovery", "/recovery"], ["Support preferences", "/my-plan?view=support"]),
  purpose: links(["Goals", "/goals"], ["Projects", "/projects"], ["Plans", "/plans"], ["Learning", "/my-plan?view=learning"], ["DW assignments", "/my-plan?view=assignments"]),
  body: links(["Workouts", "/workout"], ["Movement plan", "/my-plan?view=movement"], ["Health data", "/health-data"], ["Meal prep", "/meal-prep"], ["Shopping list", "/shopping-list"], ["Wearables", "/wearable-manager"]),
  habits: links(["Habits", "/habits"], ["Routines", "/routines"], ["Systems", "/systems"], ["Challenges", "/challenges"], ["Accountability", "/accountability"]),
  becoming: links(["Becoming Me", "/my-plan?view=learning"]),
  story: links(["Journal", "/journal"], ["Progress", "/profile/progress"], ["Saved knowledge", "/my-plan?view=knowledge"], ["Library", "/library"]),
  identity: links(["Life map", "/life-blueprint"], ["Life system document", "/life-system/document?from=identity"], ["Cosmic Hub", "/cosmic"], ["Guidance", "/guidance"]),
  world: links(["Finances", "/finances"], ["Relationships", "/relationships"], ["Community", "/community"], ["Explore", "/feed"], ["Tools", "/tools"]),
};
