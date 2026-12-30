import type { JourneyLesson } from "../shared/transformation";
import type { CompanionContext } from "./lib/companion-context";

export type FeedStreamBucket = "constructive" | "recreational" | "social";

export interface FeedEngineItem {
  id: string;
  title: string;
  description: string;
  type: string;
  category: string | null;
  source: string;
  duration: string | null;
  thumbnail: string | null;
  url: string;
  route: string | null;
  createdAt: string | null;
  liked?: boolean;
  favorited?: boolean;
  saved?: boolean;
}

export interface RankedFeedItem extends FeedEngineItem {
  relevance: number;
  streamBucket: FeedStreamBucket;
  whyForYou?: string;
}

function scoreText(value: string | null | undefined, query: string): number {
  const haystack = (value ?? "").toLowerCase();
  if (!haystack || !query) return 0;
  if (haystack === query) return 40;
  if (haystack.startsWith(query)) return 20;
  if (haystack.includes(query)) return 10;
  return 0;
}

function inferBucket(item: FeedEngineItem): FeedStreamBucket {
  const type = item.type.toLowerCase();
  const category = (item.category ?? "").toLowerCase();
  if (type.includes("cosmic_update") || category.includes("cosmic")) return "constructive";
  if (type.includes("meme") || type.includes("quote") || category.includes("fun")) return "recreational";
  if (category.includes("community") || category.includes("social")) return "social";
  if (type.includes("audio") || type.includes("video") || type.includes("article")) return "constructive";
  return "recreational";
}

function matchingInterest(text: string, context: CompanionContext): string | undefined {
  return [
    ...context.interests.deepDives,
    ...context.interests.currentObsessions,
    ...context.interests.popCulture,
    ...context.interests.spiritualCuriosity,
  ].find((entry) => {
    const needle = entry.trim().toLowerCase();
    return needle.length >= 3 && text.includes(needle);
  });
}

function withElectricalRules(score: number, item: FeedEngineItem, context: CompanionContext): number {
  let next = score;
  const text = `${item.title} ${item.description} ${item.category ?? ""}`.toLowerCase();

  if (context.zones.physical.trend === "dim" && (text.includes("physical") || text.includes("workout") || text.includes("food"))) {
    next += 8;
  }

  if (
    context.cosmicWeather.activeCurrents.includes("Wave Current") &&
    (text.includes("emotional") || text.includes("reflection") || text.includes("long"))
  ) {
    next += 7;
  }

  if (context.cosmicWeather.activeCurrents.includes("Mercury Retrograde") && (text.includes("throwback") || text.includes("nostalgia") || text.includes("meme"))) {
    next += 6;
  }

  return next;
}

function buildBucketTargets(limit: number): Record<FeedStreamBucket, number> {
  const ratios: Record<FeedStreamBucket, number> = {
    constructive: 0.4,
    recreational: 0.4,
    social: 0.2,
  };
  const buckets: FeedStreamBucket[] = ["constructive", "recreational", "social"];
  const targets = Object.fromEntries(
    buckets.map((bucket) => [bucket, Math.floor(limit * ratios[bucket])]),
  ) as Record<FeedStreamBucket, number>;
  let remaining = limit - Object.values(targets).reduce((sum, count) => sum + count, 0);

  while (remaining > 0) {
    const nextBucket = buckets
      .map((bucket) => ({
        bucket,
        remainder: limit * ratios[bucket] - targets[bucket],
      }))
      .sort((a, b) => b.remainder - a.remainder)[0]?.bucket;

    if (!nextBucket) break;
    targets[nextBucket] += 1;
    remaining -= 1;
  }

  return targets;
}

function rebalanceMix<T extends RankedFeedItem>(items: T[], limit: number): T[] {
  const targets = buildBucketTargets(limit);

  const pools: Record<FeedStreamBucket, T[]> = {
    constructive: [],
    recreational: [],
    social: [],
  };

  for (const item of items) pools[item.streamBucket].push(item);

  const picked: T[] = [];
  const counts: Record<FeedStreamBucket, number> = {
    constructive: 0,
    recreational: 0,
    social: 0,
  };
  const poolIndexes: Record<FeedStreamBucket, number> = {
    constructive: 0,
    recreational: 0,
    social: 0,
  };
  const buckets: FeedStreamBucket[] = ["constructive", "recreational", "social"];

  while (picked.length < limit) {
    const available = buckets.filter((bucket) => poolIndexes[bucket] < pools[bucket].length);
    if (available.length === 0) break;

    const nextBucket = available
      .map((bucket) => ({
        bucket,
        deficit: (targets[bucket] * (picked.length + 1)) / Math.max(limit, 1) - counts[bucket],
      }))
      .sort((a, b) => b.deficit - a.deficit)[0]?.bucket;

    if (!nextBucket) break;
    picked.push(pools[nextBucket][poolIndexes[nextBucket]++]);
    counts[nextBucket] += 1;
  }

  return picked;
}

export function rankFeedItems(
  items: FeedEngineItem[],
  options: {
    context: CompanionContext;
    personalized?: boolean;
    journeyFocus?: JourneyLesson;
    query: string;
    filter: string;
    sort: "relevant" | "latest";
    offset: number;
    limit: number;
  },
): { items: RankedFeedItem[]; hasMore: boolean; nextCursor: number | null } {
  const personalized = options.personalized !== false && options.sort === "relevant";
  const ranked = items
    .map((item) => {
      const textRelevance =
        scoreText(item.title, options.query) +
        scoreText(item.description, options.query) +
        scoreText(item.category, options.query);
      const streamBucket = inferBucket(item);
      // Topic match, not a diagnosis or engagement-maximization score.
      // Recreational/social content remains in the existing balanced mix.
      const topicWords = personalized ? options.journeyFocus?.searchTerms.toLowerCase().split(/\s+/) ?? [] : [];
      const text = `${item.title} ${item.description} ${item.category ?? ""}`.toLowerCase();
      const matchesJourney = streamBucket === "constructive" && topicWords.some(word => word.length >= 4 && text.includes(word));
      const interest = personalized ? matchingInterest(text, options.context) : undefined;
      const base = textRelevance + (matchesJourney ? 12 : 0) + (interest ? 10 : 0);
      const relevance = personalized ? withElectricalRules(base + (item.favorited ? 3 : 0) + (item.liked ? 1 : 0), item, options.context) : base;
      const whyForYou = matchesJourney ? `Related to your current journey theme: ${options.journeyFocus!.theme}` :
        interest ? `Matches your saved interest in ${interest}` : undefined;
      return {
        ...item,
        relevance,
        textRelevance,
        streamBucket,
        whyForYou,
      };
    })
    .filter((item) => {
      if (options.filter === "all") return true;
      const normalized = options.filter.toLowerCase();
      return item.type.toLowerCase() === normalized || (item.category ?? "").toLowerCase() === normalized;
    })
    .filter((item) => (options.query ? item.textRelevance > 0 : true))
    .sort((a, b) => {
      if (options.sort === "latest") {
        return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
      }
      return b.relevance - a.relevance || a.title.localeCompare(b.title);
    });

  const mixed = options.sort === "latest" ? ranked : rebalanceMix(ranked, ranked.length);
  const paged = mixed.slice(options.offset, options.offset + options.limit);
  const nextOffset = options.offset + options.limit;
  const hasMore = nextOffset < mixed.length;

  return {
    items: paged.map(({ textRelevance: _textRelevance, ...item }) => item),
    hasMore,
    nextCursor: hasMore ? nextOffset : null,
  };
}
