import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { JourneyLink } from "@/lib/journey-navigation";
import { useHomeDiscovery } from "../use-home-discovery";
import { LearningPreferenceFields } from "@/components/learning-preference-fields";
import { discoveryCategories, discoveryFocusChoices, isDiscoveryFocus, type DiscoveryCategory, type HomeDiscoveryItem } from "@shared/home-discovery";

export function DiscoverySuggestion({ category }: { category?: DiscoveryCategory }) {
  const { items, ready, error, offline, focus, setFocus, pendingId, dismiss, recheck } = useHomeDiscovery();
  const [announcement, setAnnouncement] = useState("");
  const dismissed = useRef<HomeDiscoveryItem | null>(null);
  const item = category ? items.find(entry => entry.category === category) : items[0];

  useEffect(() => {
    const previous = dismissed.current;
    if (!previous || pendingId) return;
    if (error) {
      dismissed.current = null;
      return;
    }
    if (!ready || items.some(entry => entry.id === previous.id)) return;
    dismissed.current = null;
    const replacement = items.find(entry => entry.category === previous.category);
    setAnnouncement(replacement ? `Dismissed ${previous.title}. Suggested next: ${replacement.title}.` : `Dismissed ${previous.title}.`);
  }, [error, items, pendingId, ready]);

  return (
    <section className="space-y-3 border-y border-border/70 py-4" aria-labelledby="research-suggestion-title">
      <h2 className="lake-editorial-title text-xl" id="research-suggestion-title">Suggested for you</h2>
      {item ? (
        <article className="space-y-1.5" data-testid="discovery-suggestion" data-discovery-id={item.id} data-discovery-category={item.category}>
          <p className="text-xs font-medium text-primary">{discoveryCategories.find(choice => choice.id === item.category)?.label} · {item.format}</p>
          <h3 className="font-medium">{item.title}</h3>
          <p className="text-sm text-muted-foreground">{item.description}</p>
          <p className="text-xs text-muted-foreground">{item.source}
            {item.sourceDate && <> · <time dateTime={item.sourceDate}>{item.sourceDate}</time></>}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button asChild variant="outline" className="min-h-11"><JourneyLink href={item.href}>{item.actionLabel}</JourneyLink></Button>
            <Button type="button" variant="ghost" className="min-h-11" aria-label={`Dismiss ${item.title}`} aria-disabled={!!pendingId}
              onClick={() => {
                if (pendingId || dismissed.current?.id === item.id) return;
                dismissed.current = item;
                setAnnouncement("");
                dismiss(item);
              }}>Dismiss</Button>
          </div>
          <details className="text-xs text-muted-foreground">
            <summary className="min-h-11 cursor-pointer py-3">Why this appeared</summary>
            <p className="pb-2">{item.reason}</p>
          </details>
        </article>
      ) : !ready && !error ? (
        <p role="status" className="text-sm text-muted-foreground">{offline ? "Reconnect to check your saved suggestions." : "Checking your suggestions…"}</p>
      ) : ready && !error ? (
        <p className="text-sm text-muted-foreground">There are no more suggestions here. You can still browse the guides.</p>
      ) : null}
      {error && <div role="status" className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p>{error}</p>
        {!offline && <Button type="button" variant="outline" className="min-h-11" onClick={recheck}>Retry suggestions</Button>}
      </div>}
      <p className="sr-only" role="status">{announcement}</p>
      <LearningPreferenceFields>
        <label className="grid gap-1 text-sm">
          Discovery interests
          <select className="min-h-11 max-w-full rounded-md border bg-background px-2"
            value={focus} onChange={event => {
              if (isDiscoveryFocus(event.target.value)) setFocus(event.target.value);
            }}>
            {discoveryFocusChoices.map(choice => <option key={choice.id} value={choice.id}>{choice.label}</option>)}
          </select>
        </label>
      </LearningPreferenceFields>
    </section>
  );
}
