import { Children, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

const positions = new Map<string, number>();

export function HomeRail({ title, testId, ownerId, single = false, firstCardPreference, children }: {
  title: string;
  testId: string;
  ownerId?: string;
  single?: boolean;
  firstCardPreference?: string | null;
  children: ReactNode;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const cards = Children.toArray(children);
  const [selected, setSelected] = useState(0);
  const priorPreference = useRef(firstCardPreference);
  const active = Math.min(selected, Math.max(0, cards.length - 1));
  const trackId = `${testId}-track`;
  const key = `${ownerId ?? "guest"}:${testId}`;

  function closestCard(rail: HTMLDivElement) {
    const first = rail.children[0] as HTMLElement | undefined;
    if (!first) return 0;
    let index = 0;
    let distance = Infinity;
    for (const [candidate, child] of Array.from(rail.children).entries()) {
      if (!(child instanceof HTMLElement)) continue;
      const next = Math.abs(child.offsetLeft - first.offsetLeft - rail.scrollLeft);
      if (next < distance) {
        distance = next;
        index = candidate;
      }
    }
    return index;
  }

  useLayoutEffect(() => {
    const rail = railRef.current;
    const saved = positions.get(key);
    if (!rail || !saved) return;
    if (rail.clientWidth) {
      rail.scrollLeft = saved;
      if (single) setSelected(closestCard(rail));
      return;
    }
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (!rail.clientWidth) return;
      rail.scrollLeft = saved;
      if (single) setSelected(closestCard(rail));
      observer.disconnect();
    });
    observer.observe(rail);
    return () => observer.disconnect();
  }, [key, single]);

  useLayoutEffect(() => {
    if (firstCardPreference === priorPreference.current) return;
    priorPreference.current = firstCardPreference;
    positions.delete(key);
    if (railRef.current) railRef.current.scrollLeft = 0;
    setSelected(0);
  }, [firstCardPreference, key]);

  const select = (candidate: number) => {
    const rail = railRef.current;
    const index = Math.min(Math.max(0, candidate), cards.length - 1);
    const card = rail?.children[index];
    const first = rail?.children[0];
    if (!rail || !(card instanceof HTMLElement) || !(first instanceof HTMLElement) || index === active) return;
    rail.scrollLeft = card.offsetLeft - first.offsetLeft;
    setSelected(index);
  };
  const move = (direction: number) => {
    const rail = railRef.current;
    if (single) select(active + direction);
    else if (rail) rail.scrollBy({ left: direction * rail.clientWidth * .88, behavior: "auto" });
  };
  function navigateCards(event: KeyboardEvent<HTMLDivElement>) {
    if (!single || event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return;
    const next = event.key === "ArrowRight" ? active + 1 : event.key === "ArrowLeft" ? active - 1
      : event.key === "Home" ? 0 : event.key === "End" ? cards.length - 1 : null;
    if (next === null) return;
    event.preventDefault();
    select(next);
  }

  return (
    <section aria-label={title} aria-roledescription={single ? "carousel" : undefined} data-testid={testId} className="min-w-0 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold">{title}</h2>
        {(!single || cards.length > 1) && <div className="flex shrink-0 gap-1">
          <button type="button" aria-controls={trackId} aria-label={`Previous card: ${title}`} aria-disabled={single && active === 0} className="flex size-11 items-center justify-center rounded-full border border-border focus-visible:ring-2 focus-visible:ring-primary aria-disabled:opacity-40" onClick={() => move(-1)}><ChevronRight aria-hidden="true" className="h-4 w-4 rotate-180" /></button>
          <button type="button" aria-controls={trackId} aria-label={`Next card: ${title}`} aria-disabled={single && active === cards.length - 1} className="flex size-11 items-center justify-center rounded-full border border-border focus-visible:ring-2 focus-visible:ring-primary aria-disabled:opacity-40" onClick={() => move(1)}><ChevronRight aria-hidden="true" className="h-4 w-4" /></button>
        </div>}
      </div>
      <div id={trackId} ref={railRef} onKeyDown={navigateCards} onScroll={event => {
        const rail = event.currentTarget;
        if (!rail.clientWidth) return;
        positions.set(key, rail.scrollLeft);
        if (single) setSelected(closestCard(rail));
      }} className={`relative flex min-w-0 gap-3 overflow-x-auto snap-x snap-mandatory pb-2 outline-none focus-visible:ring-2 focus-visible:ring-primary [&>*]:shrink-0 [&>*]:snap-start [&>*]:min-w-0 ${single ? "[&>*]:basis-full" : "[&>*]:basis-[86%]"}`} tabIndex={0} role="group" aria-label={`${title} cards`}>
        {single ? cards.map((card, index) => (
          <div key={index} role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${cards.length}`}
            aria-hidden={active !== index} ref={element => { element?.toggleAttribute("inert", active !== index); }}>
            {card}
          </div>
        )) : children}
      </div>
      {single && cards.length > 1 && (
        <div className="flex justify-center gap-1.5" data-testid={`${testId}-position`}>
          <span className="sr-only" role="status">Card {active + 1} of {cards.length}</span>
          {cards.map((_, index) => <span key={index} aria-hidden="true" className={`h-1.5 rounded-full ${index === active ? "w-4 bg-primary" : "w-1.5 bg-border"}`} />)}
        </div>
      )}
    </section>
  );
}
