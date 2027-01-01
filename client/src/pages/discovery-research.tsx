import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { JourneyLink } from "@/lib/journey-navigation";
import { useJourneyNavigation } from "@/lib/journey-navigation";
import { useAuth } from "@/hooks/use-auth";
import { useLearningPreferences } from "@/hooks/use-learning-preferences";
import { LearningPreferenceFields } from "@/components/learning-preference-fields";
import { LearningGuideSteps } from "@/components/learning-guide-steps";
import { DiscoverySuggestion } from "@/features/home/components/DiscoverySuggestion";
import { homeChatIntentHref } from "@/features/home/home-chat-intent";
import { learningRequest } from "@/lib/learning-request";
import {
  discoveryCategories, discoveryGuidePath, discoveryResearchPath, getDiscoveryGuide, searchDiscoveryGuides,
  type DiscoveryCategory,
} from "@shared/home-discovery";

type Guide = NonNullable<ReturnType<typeof getDiscoveryGuide>>;

function DiscoveryGuideView({ guide }: { guide: Guide }) {
  const { user } = useAuth();
  const { preferences } = useLearningPreferences();
  const journey = useJourneyNavigation();
  const sourceLink = guide.source && <section className="space-y-2 border-t border-border/70 pt-4" aria-label="Optional source">
    <p className="text-sm text-muted-foreground">Optional {guide.source.format.toLowerCase()} · {guide.source.publisher}
      {guide.source.published && <> · <time dateTime={guide.source.published}>{guide.source.published.slice(0, 4)}</time></>}
    </p>
    <Button variant="outline" className="min-h-11 max-w-full whitespace-normal text-left" asChild>
      <a href={guide.source.href} target="_blank" rel="noopener noreferrer">
        {guide.source.title}<ExternalLink className="size-4 shrink-0" aria-hidden="true" />
      </a>
    </Button>
  </section>;
  const showVideoFirst = preferences.format === "watch" && guide.source?.format === "Video";

  return (
    <article className="space-y-5" aria-labelledby="discovery-guide-title">
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">{discoveryCategories.find(choice => choice.id === guide.category)?.label} · DWAI local guide</p>
        <h2 id="discovery-guide-title" className="lake-editorial-title text-3xl">{guide.title}</h2>
        <p className="text-sm text-muted-foreground">{guide.description}</p>
      </div>
      <LearningGuideSteps steps={guide.steps}
        detail={guide.source ? "Compare your own notes with the optional source. Keep your observations separate from what the source explains."
          : "If you try it again, change one thing at a time so you can tell what made a difference."}
        watch={showVideoFirst ? sourceLink : undefined}
        onChat={() => journey.open(homeChatIntentHref(user?.id,
          `Help me explore “${guide.title}.” ${learningRequest(preferences)}`.trim()))}
      />
      {!showVideoFirst && sourceLink}
      <div className="flex flex-wrap gap-2">
        {guide.next && <Button className="min-h-11" variant="outline" asChild><JourneyLink href={guide.next.href}>{guide.next.label}</JourneyLink></Button>}
        <Button className="min-h-11" variant="ghost" asChild><JourneyLink href={discoveryResearchPath}>Browse local guides</JourneyLink></Button>
      </div>
      <LearningPreferenceFields />
    </article>
  );
}

export function DiscoveryResearch({ guideId }: { guideId: string | null }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<DiscoveryCategory>();
  const guide = getDiscoveryGuide(guideId);
  if (guide) return <DiscoveryGuideView key={guide.id} guide={guide} />;

  const results = searchDiscoveryGuides(query, category);
  return (
    <section className="space-y-4" aria-label="Research & try">
      {guideId && <p role="status" className="text-sm text-muted-foreground">This guide is unavailable. You can open another below.</p>}
      <p className="text-sm text-muted-foreground">Find an activity or explore a question. Search stays on this device. Published sources open when you choose a link.</p>
      <Input type="search" className="min-h-11" aria-label="Search local guides" placeholder="Search local guides"
        value={query} maxLength={100} onChange={event => setQuery(event.target.value)} />
      <div role="group" aria-label="Guide categories" className="flex flex-wrap gap-1.5">
        <Button type="button" className="min-h-11" size="sm" variant={category ? "ghost" : "secondary"}
          aria-pressed={!category} onClick={() => setCategory(undefined)}>All</Button>
        {discoveryCategories.map(choice => <Button key={choice.id} type="button" className="min-h-11" size="sm"
          variant={category === choice.id ? "secondary" : "ghost"} aria-pressed={category === choice.id}
          onClick={() => setCategory(choice.id)}>{choice.label}</Button>)}
      </div>
      {!query.trim() ? <DiscoverySuggestion category={category} /> : <LearningPreferenceFields />}
      {results.length === 0 && <p role="status" className="text-sm text-muted-foreground">No local guides match. Try another topic or category.</p>}
      <ul className="divide-y divide-border/70">
        {results.map(item => <li key={item.id}>
          <JourneyLink className="block min-h-11 py-3" href={discoveryGuidePath(item.id)}>
            <span className="block font-medium">{item.title}</span>
            <span className="block text-sm text-muted-foreground">{item.description}</span>
          </JourneyLink>
        </li>)}
      </ul>
    </section>
  );
}
