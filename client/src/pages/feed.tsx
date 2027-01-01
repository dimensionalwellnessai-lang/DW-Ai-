import { useDeferredValue, useState, type ReactNode } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearch } from "wouter";
import {
  Bookmark, ChevronRight, Compass, ExternalLink, Heart, Loader2, Moon, RefreshCw,
  Search, ShieldOff, SlidersHorizontal, Sparkles, Star, Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/page-header";
import { HomeRail } from "@/features/home/components/HomeRail";
import { usePageMeta } from "@/hooks/use-page-meta";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, parseApiError } from "@/lib/queryClient";
import { JourneyLink, useJourneyNavigation, useJourneyScroll } from "@/lib/journey-navigation";
import { cn } from "@/lib/utils";
import type { SavedContent } from "@shared/schema";
import { journeyChatUrl } from "@shared/transformation";
import { discoveryResearchPath } from "@shared/home-discovery";
import { DiscoveryResearch } from "./discovery-research";

interface FeedItem {
  id: string;
  title: string;
  description: string;
  type: string;
  streamBucket?: "constructive" | "recreational" | "social";
  category: string | null;
  source: string;
  duration: string | null;
  thumbnail: string | null;
  url: string;
  route: string | null;
  liked: boolean;
  favorited: boolean;
  whyForYou?: string;
  timingNote?: string;
}

interface FeedResponse {
  items: FeedItem[];
  hasMore: boolean;
  nextCursor: number | null;
}

const views = [
  { id: "for-you", label: "For you" },
  { id: "explore", label: "Explore" },
  { id: "saved", label: "Saved" },
  { id: "community", label: "Community" },
] as const;

const filters = [
  { id: "all", label: "All" },
  { id: "article", label: "Articles" },
  { id: "video", label: "Videos" },
  { id: "meme", label: "Memes" },
  { id: "quote", label: "Quotes" },
  { id: "audio", label: "Audio" },
  { id: "cosmic_update", label: "Cosmic" },
  { id: "social", label: "Social" },
] as const;

const discoveryLinks = [
  { title: "Take a quiet moment", description: "Audio, stillness and spiritual practices.", href: "/spiritual", icon: Sparkles },
  { title: "Find your people", description: "Browse conversations and shared interests.", href: "/feed?tab=community", icon: Users },
  { title: "Discover the cosmos", description: "Optional astrology and numerology for reflection.", href: "/feed?filter=cosmic_update", icon: Moon },
  { title: "Learn something new", description: "Continue a lesson or build a practice plan with DW.", href: "/my-plan?view=learning", icon: Compass },
];

const communityLinks = [
  { title: "Community", description: "See discussions and browse groups.", href: "/community" },
  { title: "Group challenges", description: "Choose a shared activity at your pace.", href: "/group-challenges" },
  { title: "Shared Attention", description: "See availability for shared activities.", href: "/shared-attention" },
  { title: "Relationships", description: "Your contacts and connection plans.", href: "/relationships" },
];

const feedLabels = { constructive: "Learn", recreational: "Enjoy", social: "Connect" };
type Interaction = "like" | "favorite" | "hide" | "save" | "remove";

function internalLink(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return;
  const url = new URL(value, "https://dwai.invalid");
  if (url.origin === "https://dwai.invalid") return url.pathname + url.search + url.hash;
}

function externalLink(value: string): string | undefined {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" || url.protocol === "http:") return url.href;
  } catch {
    // Internal resource markers do not open as external URLs.
  }
}

function OpenSource({ url, route }: { url: string; route?: unknown }) {
  const external = externalLink(url);
  const internal = internalLink(route) ?? internalLink(url);
  if (external) return (
    <Button size="sm" variant="outline" className="min-h-11" asChild>
      <a href={external} target="_blank" rel="noopener noreferrer">Open source <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /></a>
    </Button>
  );
  if (internal) return <Button size="sm" variant="outline" className="min-h-11" asChild><JourneyLink href={internal}>Open</JourneyLink></Button>;
  return null;
}

function Choices({ children, label }: { children: ReactNode; label: string }) {
  return <div role="group" aria-label={label} className="flex gap-1.5 overflow-x-auto overscroll-x-contain pb-1">{children}</div>;
}

export default function FeedPage() {
  usePageMeta("Explore", "Discover, learn, enjoy and connect at your pace.");
  const journey = useJourneyNavigation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const requestedTab = params.get("tab");
  const tab = requestedTab === "research" ? "research" : views.find(view => view.id === requestedTab)?.id ?? "for-you";
  const researchGuide = tab === "research" ? params.get("guide") : null;
  const filter = filters.find(choice => choice.id === params.get("filter"))?.id ?? "all";
  const query = params.get("q") ?? "";
  const [toolsOpen, setToolsOpen] = useState(() => query.length > 0 || params.has("sort"));
  const deferredQuery = useDeferredValue(query.trim());
  const sort = params.get("sort") === "latest" || (!params.has("sort") && tab === "explore") ? "latest" : "relevant";
  const browsing = tab === "for-you" || tab === "explore";
  const { user, hasKnownSession, sessionUnavailable, refetch: refetchSession } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const owner = user?.id;

  function exploreHref(changes: Record<string, string | null>) {
    const next = new URLSearchParams(search);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    return next.size ? "/feed?" + next : "/feed";
  }

  const signIn = "/login?" + new URLSearchParams({ returnTo: exploreHref({}) });
  const queryString = new URLSearchParams({ search: deferredQuery, filter, sort, limit: "12", scope: tab === "explore" ? "browse" : "personalized" }).toString();
  const feed = useInfiniteQuery<FeedResponse>({
    queryKey: ["/api/feed", owner ?? "guest", queryString],
    initialPageParam: 0,
    enabled: hasKnownSession && browsing,
    queryFn: async ({ pageParam }) => (await apiRequest("GET", `/api/feed?${queryString}&cursor=${pageParam}`)).json(),
    getNextPageParam: page => page.hasMore ? page.nextCursor ?? undefined : undefined,
    staleTime: 60_000,
  });
  const saved = useQuery<SavedContent[]>({
    queryKey: ["/api/saved-content", owner],
    enabled: !!owner && (browsing || tab === "saved"),
    queryFn: async () => (await apiRequest("GET", "/api/saved-content")).json(),
  });
  const waitingForFeed = browsing && feed.isPending && !feed.isPaused;
  const waitingForSaved = tab === "saved" && !!owner && saved.isPending && !saved.isPaused;
  useJourneyScroll(`${owner ?? "guest"}:${journey.address}`, undefined, hasKnownSession && !waitingForFeed && !waitingForSaved);

  const [dismissed, dismiss] = useState<{owner?:string;keys:string[]}>({keys:[]});
  const interaction = useMutation({
    networkMode: "always",
    mutationFn: async ({ item, action, savedItem }: { item?: FeedItem; action: Interaction; savedItem?: SavedContent }) => {
      if (!owner) throw new Error("Sign in to change saved discoveries.");
      if (action === "remove" && savedItem) {
        await apiRequest("DELETE", "/api/saved-content/" + encodeURIComponent(savedItem.id));
        return;
      }
      if (!item) throw new Error("This discovery is unavailable.");
      if (action === "save") {
        await apiRequest("POST", "/api/saved-content", {
          contentType: item.type, title: item.title, description: item.description, url: item.url,
          source: item.source, duration: item.duration, thumbnail: item.thumbnail,
          metadata: { explore: true, route: internalLink(item.route) },
        });
        return;
      }
      await apiRequest("POST", "/api/feed/interactions", {
        contentId: item.id, contentTitle: item.title, contentType: item.type, contentUrl: item.url,
        collectionKey: item.category ?? undefined, action,
        state: (action === "like" && item.liked) || (action === "favorite" && item.favorited) ? "cleared" : "active",
      });
    },
    onSuccess: async (_, { action,item }) => {
      if(action==="hide"&&item)dismiss(old=>({owner,keys:[...(old.owner===owner?old.keys:[]),item.id]}));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/api/feed"] }),
        queryClient.invalidateQueries({ queryKey: ["/api/saved-content", owner] }),
      ]);
      const confirmation = { like: "Preference updated", favorite: "Favorite updated", hide: "Hidden from your stream", save: "Saved to Explore", remove: "Removed from Saved" };
      toast({ title: confirmation[action] });
    },
    onError: error => toast({ title: "Explore could not save that change", description: parseApiError(error), variant: "destructive" }),
  });

  const visibleItems = (feed.data?.pages ?? []).flatMap(page => page.items)
    .filter(item=>dismissed.owner!==owner||!dismissed.keys.includes(item.id)).filter(item => filter === "cosmic_update" || item.type !== "cosmic_update");
  const savedItems = saved.data ?? [];
  const savedUrls = new Set(savedItems.map(item => item.url));
  const isPersonalized = tab === "for-you" && !!owner;
  const renderCard = (item: FeedItem, featured: boolean) => (
    <FeedCard key={`${item.id}-${item.url}`} item={item} featured={featured} personalized={isPersonalized}
      signedIn={!!owner} saved={savedUrls.has(item.url)} saveReady={saved.isSuccess}
      pending={interaction.isPending} onInteract={action => interaction.mutate({ item, action })} />
  );

  return (
    <div className="w-full">
      <PageHeader title={tab === "research" ? "Research & try" : "Explore"} showBack={tab === "research"}
        backPath={tab === "research" ? (researchGuide ? discoveryResearchPath : "/feed") : undefined} />
      <div className="mx-auto max-w-2xl space-y-5 px-4 pb-28">
        <nav aria-label="Explore views" className="flex gap-1 overflow-x-auto border-b border-border/70">
          {views.map(view => <Link
            key={view.id}
            href={exploreHref({ tab: view.id === "for-you" ? null : view.id, guide: null })}
            aria-current={tab === view.id ? "page" : undefined}
            className={cn("flex flex-1 min-h-11 shrink-0 items-center justify-center whitespace-nowrap border-b-2 px-2 text-sm", tab === view.id ? "border-primary font-medium text-primary" : "border-transparent text-muted-foreground")}
          >{view.label}</Link>)}
        </nav>

        {tab === "research" && <DiscoveryResearch guideId={researchGuide} />}

        {browsing && <>
          <section className="space-y-2" aria-label="The Current discoveries">
            <Choices label="Content types">
              {filters.map(choice => <Button key={choice.id} size="sm" variant={filter === choice.id ? "secondary" : "ghost"}
                aria-current={filter === choice.id ? "true" : undefined} className="min-h-11 shrink-0 rounded-full"
                asChild><Link href={exploreHref({ filter: choice.id === "all" ? null : choice.id })}>{choice.label}</Link></Button>)}
            </Choices>
            <JourneyLink href={discoveryResearchPath} className="inline-flex min-h-11 items-center gap-2 text-sm text-primary">
              Research & try <ChevronRight className="size-4" aria-hidden="true" />
            </JourneyLink>
            <details className="space-y-2" open={toolsOpen} onToggle={event => setToolsOpen(event.currentTarget.open)}>
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                <SlidersHorizontal className="size-4" aria-hidden="true" /> Search & sort
              </summary>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input type="search" value={query} maxLength={200} aria-label="Search discoveries" placeholder="Search discoveries"
                  onChange={event => journey.replace(exploreHref({ q: event.target.value || null }))} className="min-h-11 pl-9" />
              </div>
              <div className="flex justify-between gap-2">
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  Sort
                  <select aria-label="Sort discoveries" value={sort} className="min-h-11 rounded-md border border-border bg-background px-2 text-foreground"
                    onChange={event => journey.replace(exploreHref({ sort: event.target.value }))}>
                    <option value="relevant">Relevant</option>
                    <option value="latest">Latest</option>
                  </select>
                </label>
                <Button type="button" size="sm" variant="ghost" className="min-h-11" aria-label="Refresh discoveries" disabled={!hasKnownSession || feed.isFetching} onClick={() => void feed.refetch()}>
                  <RefreshCw className={cn("size-4", feed.isRefetching && "animate-spin")} aria-hidden="true" /> Refresh
                </Button>
              </div>
            </details>
          </section>

          {filter === "cosmic_update" && (
            <JourneyLink href="/cosmic" className="flex min-h-16 items-center gap-3 rounded-2xl border border-violet-400/30 bg-violet-500/10 p-4 text-sm">
              <Moon className="h-5 w-5 shrink-0 text-violet-600 dark:text-violet-300" aria-hidden="true" />
              <span className="flex-1"><strong className="block">Cosmic Hub</strong><span className="text-muted-foreground">Astrology, moon phases and numerology for optional reflection.</span></span>
              <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </JourneyLink>
          )}

          {((!hasKnownSession && !sessionUnavailable) || feed.isLoading) && <p role="status" className="py-6 text-sm text-muted-foreground">Loading discoveries…</p>}
          {feed.isPaused && !feed.data && <p role="status" className="text-sm text-muted-foreground">Reconnect to load discoveries.</p>}
          {!hasKnownSession && sessionUnavailable && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-4 text-sm">
            <p>Explore could not check your session.</p>
            <Button variant="outline" size="sm" onClick={() => void refetchSession()}>Retry</Button>
          </div>}
          {feed.isError && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-4 text-sm">
              <p>{visibleItems.length ? "Couldn’t refresh. Showing the last loaded discoveries." : "Discoveries could not load."}</p>
              <Button variant="outline" size="sm" onClick={() => void feed.refetch()}>Retry</Button>
            </div>
          )}
          {owner && saved.isError && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              Saved status is unavailable.
              <Button variant="ghost" size="sm" onClick={() => void saved.refetch()}>Retry</Button>
            </div>
          )}
          {feed.isSuccess && visibleItems.length === 0 && (
            <p className="rounded-xl border p-4 text-sm text-muted-foreground">
              {deferredQuery || filter !== "all" ? "No discoveries match. Try another search or filter." : "There are no discoveries to show yet."}
            </p>
          )}
          <div aria-live="polite" aria-atomic="false" data-testid="discovery-first">{visibleItems[0] && renderCard(visibleItems[0], true)}</div>
          {filter === "all" && !deferredQuery && (
            <HomeRail title="More to discover" testId="explore-discovery-carousel">
              {discoveryLinks.map(departure => (
                <JourneyLink key={departure.title} href={departure.href} className="flex min-h-24 items-center gap-3 rounded-2xl border border-border/70 bg-muted/30 p-4">
                  <departure.icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <span><strong className="block text-sm">{departure.title}</strong><span className="block text-sm text-muted-foreground">{departure.description}</span></span>
                </JourneyLink>
              ))}
            </HomeRail>
          )}
          {visibleItems.slice(1).map(item => renderCard(item, false))}
          {feed.hasNextPage && !feed.isError && (
            <div className="text-center">
              <Button variant="outline" disabled={feed.isFetchingNextPage} onClick={() => void feed.fetchNextPage()}>
                {feed.isFetchingNextPage && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} More to explore
              </Button>
            </div>
          )}
        </>}

        {tab === "saved" && <section aria-label="Saved discoveries" className="space-y-3">
          <h2 className="text-base font-semibold">Saved by you</h2>
          {!owner ? <div className="space-y-2 rounded-xl border p-4 text-sm">
            <p>Sign in to keep discoveries and find them here.</p>
            <Button variant="outline" asChild><Link href={signIn}>Sign in</Link></Button>
          </div> : <>
            {saved.isLoading && <p role="status" className="text-sm text-muted-foreground">Loading saved discoveries…</p>}
            {saved.isPaused && !saved.data && <p role="status" className="text-sm text-muted-foreground">Reconnect to load saved discoveries.</p>}
            {saved.isError && <div role="alert" className="space-y-2 text-sm"><p>Saved discoveries could not load.</p><Button size="sm" variant="outline" onClick={() => void saved.refetch()}>Retry</Button></div>}
            {saved.isSuccess && !savedItems.length && <p className="text-sm text-muted-foreground">Save something in Explore and it will appear here.</p>}
            {savedItems.map(item => <article key={item.id} className="space-y-2 rounded-xl border border-border/70 p-4">
              <h3 className="break-words text-sm font-medium">{item.title}</h3>
              {item.description && <p className="break-words text-sm text-muted-foreground">{item.description}</p>}
              <div className="flex flex-wrap gap-2">
                <OpenSource url={item.url} route={(item.metadata as { route?: unknown } | null)?.route} />
                <Button variant="ghost" size="sm" disabled={interaction.isPending} onClick={() => interaction.mutate({ savedItem: item, action: "remove" })} aria-label={`Remove ${item.title} from Saved`}>Remove</Button>
              </div>
            </article>)}
          </>}
          <JourneyLink className="inline-flex min-h-11 items-center gap-2 text-sm text-primary" href="/my-life?view=library">Open your Life OS Library <ChevronRight className="h-4 w-4" aria-hidden="true" /></JourneyLink>
        </section>}

        {tab === "community" && <section aria-label="Community destinations" className="space-y-2">
          <h2 className="text-base font-semibold">Connect at your pace</h2>
          <ul className="divide-y divide-border/70 rounded-xl border">
            {communityLinks.map(item => <li key={item.href}>
              <JourneyLink href={item.href} className="flex min-h-14 items-center gap-3 p-3 text-sm">
                <span className="flex-1"><strong className="block">{item.title}</strong><span className="block text-muted-foreground">{item.description}</span></span>
                <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </JourneyLink>
            </li>)}
          </ul>
        </section>}
      </div>
    </div>
  );
}

function FeedCard({ item, featured, personalized, signedIn, saved, saveReady, pending, onInteract }: {
  item: FeedItem;
  featured: boolean;
  personalized: boolean;
  signedIn: boolean;
  saved: boolean;
  saveReady: boolean;
  pending: boolean;
  onInteract: (action: Interaction) => void;
}) {
  const category = item.type === "cosmic_update" ? "Optional cosmic reflection" : item.streamBucket && feedLabels[item.streamBucket];
  const discussion = journeyChatUrl(
    `Help me explore the topic titled "${item.title.slice(0, 160)}". Explain the main idea and a practical connection to my life; it is only a title, not a source you have read.`,
    "current",
  );
  const actions = [
    { name: "like", label: "Like", icon: Heart, active: item.liked },
    { name: "favorite", label: "Favorite", icon: Star, active: item.favorited },
    { name: "save", label: saved ? "Saved to Explore" : "Save to Explore", icon: Bookmark, active: saved },
    { name: "hide", label: "Not for me", icon: ShieldOff, active: false },
  ] as const;
  return (
    <article className={cn("space-y-3 border-b border-border/70 pb-4", featured ? "dw-discover-feature" : "")}>
      {item.thumbnail?.startsWith("https://") && (
        <img src={item.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" className="aspect-video w-full rounded-xl object-cover" />
      )}
      <div className="space-y-1.5">
        {(category||featured) && <p className="dw-format text-xs text-muted-foreground">{[category,featured&&item.type].filter(Boolean).join(" · ")}</p>}
        <h2 className={cn("break-words", featured ? "lake-editorial-title text-[1.7rem]" : "text-base font-semibold leading-snug")}>{item.title}</h2>
        <p className="break-words text-sm leading-relaxed text-muted-foreground">{item.description}</p>
        <p className="dw-source text-xs text-muted-foreground">{[item.source,item.duration,externalLink(item.url)?"External link · availability unverified":null].filter(Boolean).join(" · ")}</p>
      </div>
      {personalized && (item.whyForYou || item.timingNote) && <details className="text-xs text-muted-foreground">
        <summary className="min-h-11 cursor-pointer py-3">Why this appeared</summary>
        {item.whyForYou && <p>{item.whyForYou}</p>}
        {item.timingNote && <p>{item.timingNote}</p>}
      </details>}
      <div className="flex flex-wrap items-center gap-2">
        <OpenSource url={item.url} route={item.route} />
        <Button size="sm" variant="ghost" className="min-h-11" asChild><JourneyLink href={discussion}>Explore with DW</JourneyLink></Button>
      </div>
      {signedIn && <div className="flex flex-wrap gap-1 border-t border-border/60 pt-2">
        {actions.map(action => <Button
          key={action.name} type="button" size="icon" variant="ghost" className={cn("size-11", action.active && "bg-primary/10 text-primary")}
          aria-label={action.label} aria-pressed={action.name !== "hide" ? action.active : undefined}
          onClick={() => onInteract(action.name)} disabled={pending || (action.name === "save" && (!saveReady || saved))}
        ><action.icon className="h-4 w-4" aria-hidden="true" /></Button>)}
      </div>}
    </article>
  );
}
