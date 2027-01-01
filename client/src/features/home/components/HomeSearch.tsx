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

const destinations = [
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
const uniqueDestinations = [...destinationsByPath.values()];

interface SavedTaskResult {
  id: string;
  title: string;
}

export function HomeSearch() {
  const { user } = useAuth();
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
  const matchingPages = searchText ? uniqueDestinations.filter(item => {
    const path = item.path.split("?")[0];
    const route = getRouteByPath(path);
    if (route && (!isRouteEnabled(path) || (route.requiresAuth && !user))) return false;
    const searchable = `${item.name} ${item.terms}`.toLowerCase();
    return terms.every(term => searchable.includes(term));
  }).slice(0, 10) : [];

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
      <DialogContent>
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
