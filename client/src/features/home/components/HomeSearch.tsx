import { useLocation } from "wouter";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ChevronRight, Search } from "lucide-react";
import { JourneyLink } from "@/lib/journey-navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { BOTTOM_NAV_ITEMS, NAV_SECTIONS, SETTINGS_ITEMS } from "@/config/navigation";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/queryClient";
import { getRouteByPath, isRouteEnabled } from "@/routes/registry";

export const help: Record<string, [string, string]> = {
  "/settings":["Settings","Find a setting by name. Select a result to jump to the control. Search DWAI also finds settings from anywhere."],
  "/home/tools":["Tools","Filter by what you want to do. Open a tool and use Back to return to your list."],
  "/tools":["Tools","Start typing a word like workout or reflection. Choose a tool and use Back to return here."],
  "/workout":["Workout","Use Library to explore workouts and My Plans to return to saved ones. Analytics shows recorded sessions."],
  "/workout/analytics":["Workout analytics","Review logged activity over time. Open History for individual sessions."],
  "/meal-prep":["Meal plans","Choose a recipe or plan. In Shopping lists, choose From Meal Plan to build a list from a saved plan."],
  "/shopping-list":["Shopping lists","Create a list, add ingredients and check them off. Choose a different list to switch."],
  "/recovery":["Recovery","Select a practice, then save it to Routines or review a time in Calendar."],
  "/routines":["Routines","Open a template, edit the steps and save your routine. Use the task button on a step to add it to Tasks."],
  "/tasks":["Tasks","Add a task or mark one complete. Guest tasks stay in this browser."],
  "/journal":["Journal","Use New Entry to write a private note. Search past entries by title or text on this device."],
  "/my-plan":["My plan","Choose Becoming Me for learning and practice or Support preferences to change how DW helps."],
  "/command-center": ["Home", "Swipe For you to resume something or choose Discover for fresh ideas. Today opens Calendar. Use the plus beside Ask DW to find chats."],
  "/dimensions": ["Dimensions", "Choose a part of your life to open its tools. The eye takes you home."],
  "/wellness/physical": ["Physical", "Open Workouts for movement and History, or Food & Meals for your kitchen, groceries and nutrition."],
  "/wellness/workouts": ["Workouts", "Choose movements and start a session, or show DW a machine. Save for later to return to your sets."],
  "/wellness/machine": ["Machines", "Enter a name or review a photo before sending it. Check the model against its own instructions first."],
  "/wellness/practice": ["Practice", "Record each set as you go. Save for later to pause and resume your workout."],
  "/wellness/food": ["Food & Meals", "Set dietary preferences first. Add ingredients from any part of your kitchen and check suggested swaps against the label."],
  "/wellness/kitchen": ["Kitchen", "Choose Fridge, Pantry or Freezer. Add ingredients in each place to see meal ideas that use them together."],
  "/wellness/recipe": ["Cooking", "Review ingredients first. Move between steps and use the timer with this view open."],
  "/wellness/nutrition": ["Nutrition", "Search the ingredients of meals you’ve logged. Meals with missing ingredients cannot count toward a match."],
  "/calendar": ["Calendar", "Choose a view to keep the same date. Events lets you search. Open an activity and use Back to return to your place."],
  "/day/start": ["Today", "Review your next commitment or adjust the remaining day. A suggestion leaves your calendar unchanged."],
  "/my-life": ["My Life", "Open Review for recorded outcomes, then select an activity to see what happened."],
  "/weekly-review": ["Weekly Review", "Use your recorded week to reflect. Back takes you to the screen you came from."],
};

export const settingIndex = [
  ["quick","Quick Setup","times schedule focus"],
  ["practice","Practice Preferences","exercise mobility"],
  ["values","Values & Rules","boundaries"],
  ["checkin","Life Check-in","refresh life blueprint"],
  ["cosmic","Cosmic Guidance","astrology"],
  ["premium","Premium Features","subscription"],
  ["account","Account","email"],
  ["notifications","Notifications","alerts push"],
  ["reminders","Reminders","times schedule"],
  ["devices","Wearable devices","health tracker watch"],
  ["appearance","Appearance","dark mode light theme"],
  ["tours","App Tours","learn help tutorial walk through"],
  ["support","Support","feedback help report"],
  ["labs","Labs","experimental features"],
  ["privacy","Privacy","data consent memory onboarding reset delete account"],
  ["demo","Demo Mode","examples"],
].map(([id,name,terms])=>({name,terms:"settings "+terms, path:"/settings?section="+id,id}));

const destinations = [
  {name:"Export or delete account",path:"/account/delete",terms:"settings download my data remove account privacy"},
  ...["Agenda","Day","Week","Month","Events"].map(view=>({
    name:"Calendar · "+view,path:"/calendar?view="+view.toLowerCase(),terms:"schedule calendar "+view
  })),
  ...settingIndex,
  {name:"Finish setup",path:"/voice-onboarding?resume=1",terms:"resume onboarding continue introduction"},
  {name:"Daily check-ins",path:"/home/tools?view=checkins",terms:"tools mood energy"},
  {name:"Becoming Me",path:"/my-plan?view=learning",terms:"personal growth learn practice"},
  {name:"Workout builder",path:"/workout",terms:"exercise library save training"},
  {name:"Workout analytics",path:"/workout/analytics",terms:"progress strength history sessions"},
  {name:"Recovery",path:"/recovery",terms:"rest stretch"},
  {name:"Meal plans",path:"/meal-prep",terms:"meal prep plans recipes"},
  {name:"Shopping lists",path:"/shopping-list",terms:"groceries ingredients meal plan"},
  {name:"Calendar tools and imports",path:"/calendar/manage",terms:"device events csv"},
  {name:"Tasks",path:"/tasks",terms:"to do list"},
  {name:"Routines",path:"/routines",terms:"saved templates morning"},
  {name:"Journal",path:"/journal",terms:"diary reflections writing"},
  { name:"Guided app tour",path:"/app-tour",terms:"help tutorial walkthrough"},
  { name:"Adjust today",path:"/day/start?adjust=1",terms:"day changed reschedule plan energy"},
  { name:"Weekly review",path:"/my-life?view=review",terms:"progress outcomes activities week"},
  { name:"Kitchen inventory",path:"/wellness/kitchen",terms:"fridge freezer pantry meals"},
  { name:"Ingredients, allergies & dietary preferences",path:"/wellness/diet",terms:"allergy vegan food settings"},
  { name:"Compare products",path:"/wellness/compare",terms:"labels groceries prices"},
  { name:"Groceries",path:"/wellness/groceries",terms:"shopping list"},
  { name:"Nutrition",path:"/wellness/nutrition",terms:"log meal ingredients"},
  { name:"Workout history",path:"/wellness/history",terms:"sessions sets progress"},
  { name:"Show DW a machine",path:"/wellness/machine",terms:"camera workout equipment gym"},

  { name:"Chats",path:"/talk?chats=1",terms:"history conversations"},
  { name:"Explore all 8 dimensions",path:"/dimensions",terms:"wellness"},
  { name:"Physical",path:"/wellness/physical",terms:"movement health"},
  { name:"Workouts with DW",path:"/wellness/workouts",terms:"practice equipment gym camera history"},
  { name:"Food & meals",path:"/wellness/food",terms:"scan fridge pantry freezer recipes cook groceries nutrition allergies"},
  { name:"All tools & check-ins",path:"/home/tools",terms:"preferences check in support"},
  ...BOTTOM_NAV_ITEMS.map(item => ({ name: item.label, path: item.path, terms: "" })),
  ...NAV_SECTIONS.flatMap(section => section.items.map(item => ({
    name: item.name, path: item.path, terms: section.title,
  }))),
  ...SETTINGS_ITEMS.map(item => ({ name: item.name, path: item.path, terms: "settings" })),
  { name: "Support & quiet mode", path: "/my-plan?view=support", terms: "preferences notifications reminders do not disturb" },
];
const destinationsByPath = new Map<string, (typeof destinations)[number]>();
for (const item of destinations) {
  const existing = destinationsByPath.get(item.path);
  destinationsByPath.set(item.path, existing
    ? { ...existing, terms: `${existing.terms} ${item.name} ${item.terms}` }
    : item);
}
export function findDestinations(search: string, signedIn:boolean) {
  const terms = search.toLowerCase().trim().split(/\s+/);
  return [...destinationsByPath.values()].filter(item => {
    const path = item.path.split("?")[0], route=getRouteByPath(path);
    if (route && (!isRouteEnabled(path) || (route.requiresAuth && !signedIn && !["/tasks","/calendar/manage","/routines","/journal","/settings"].includes(path)))) return false;
    const searchable = (item.name+" "+item.terms).toLowerCase();
    return terms.every(term=>searchable.includes(term));
  }).sort((a,b)=>Number(b.name.toLowerCase().startsWith(terms[0]))-Number(a.name.toLowerCase().startsWith(terms[0])));
}

interface SavedTaskResult {
  id: string;
  title: string;
}

export function HomeSearch() {
  const { user } = useAuth();
  const [location] = useLocation();
  const guide = help[location.startsWith("/routines/") ? "/routines" : location];
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchText = query.trim();
  const terms = searchText.toLowerCase().split(/\s+/);
  const savedTasks = useMutation({
    mutationFn: async (query: string): Promise<SavedTaskResult[]> => {
      const response = await apiRequest("POST", "/api/search/unified", { query, categories: ["tasks"] });
      const { results } = await response.json() as { results: SavedTaskResult[] };
      return results;
    },
  });
  const currentTaskSearch = Boolean(user && searchText && savedTasks.variables === searchText);
  const matchingPages = searchText ? findDestinations(searchText,!!user) : [];

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) {
      setQuery("");
      savedTasks.reset();
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Search DWAI"
        >
          <Search className="h-5 w-5" aria-hidden="true" />
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] overflow-y-auto overscroll-contain">
        <DialogHeader className="pr-8">
          <DialogTitle>Search DWAI</DialogTitle>
          <DialogDescription>
            {user ? "Find a feature, setting, or saved task." : "Find a feature or setting."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={event => {
          event.preventDefault();
          if (user && searchText) savedTasks.mutate(searchText);
        }} className="space-y-2">
          <Input
            type="search"
            aria-label={user ? "Features, settings, and saved tasks" : "Features and settings"}
            value={query}
            maxLength={120}
            onChange={event => setQuery(event.target.value)}
          />
          {user && (
            <Button type="submit" variant="outline" disabled={!searchText || savedTasks.isPending} className="min-h-11">
              Search my tasks
            </Button>
          )}
        </form>
        {guide && (!searchText || /^(help|tutorial|how to|guide)$/i.test(searchText)) && (
          <details className="border-t pt-2 text-sm" key={location}>
            <summary className="min-h-11 cursor-pointer py-3">How to use {guide[0]}</summary>
            <p className="pb-2 leading-relaxed">{guide[1]}</p>
            <JourneyLink href="/app-tour" className="underline inline-flex min-h-11 items-center" onClick={() => changeOpen(false)}>Open the app tour</JourneyLink>
          </details>
        )}
        {searchText && (
          <section aria-labelledby="search-destinations">
            <h2 className="text-sm font-semibold" id="search-destinations">Features and settings</h2>
            {matchingPages.length ? (
              <ul className="mt-1 space-y-1">
                {matchingPages.map(item => (
                  <li key={item.path}>
                    <JourneyLink href={item.path} onClick={() => changeOpen(false)} className="flex min-h-11 items-center justify-between gap-2 rounded-lg px-2 text-sm hover:bg-muted">
                      {item.name}
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </JourneyLink>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-1 text-sm text-muted-foreground">No matching features or settings.</p>}
          </section>
        )}
        {currentTaskSearch && (
          <section aria-labelledby="search-saved-tasks">
            <h2 className="text-sm font-semibold" id="search-saved-tasks">Saved tasks</h2>
            {savedTasks.isPaused ? (
              <p role="status" className="text-sm text-muted-foreground">Task search is waiting for your connection.</p>
            ) : savedTasks.isPending ? (
              <p role="status" className="text-sm text-muted-foreground">Searching saved tasks…</p>
            ) : savedTasks.isError ? (
              <p role="status" className="text-sm text-muted-foreground">Couldn’t search your saved tasks. Try again.</p>
            ) : savedTasks.data?.length ? (
              <ul className="mt-1 space-y-1">
                {savedTasks.data.map(task => (
                  <li key={task.id}>
                    <JourneyLink href={`/tasks?selected=${encodeURIComponent(task.id)}`} onClick={() => changeOpen(false)} className="flex min-h-11 items-center rounded-lg px-2 text-sm hover:bg-muted">
                      {task.title}
                    </JourneyLink>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-1 text-sm text-muted-foreground">No saved tasks matched.</p>}
          </section>
        )}
      </DialogContent>
    </Dialog>
  );
}
