import { Children, isValidElement, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

const positions = new Map<string, number>();
const viewedCards = new Map<string, string>();

function cardOffset(rail: HTMLDivElement, index: number) {
  const card = rail.children[index];
  const first = rail.children[0];
  return card instanceof HTMLElement && first instanceof HTMLElement ? card.offsetLeft - first.offsetLeft : 0;
}

function closestCard(rail: HTMLDivElement) {
  let index = 0;
  let distance = Infinity;
  for (let candidate = 0; candidate < rail.children.length; candidate += 1) {
    const next = Math.abs(cardOffset(rail, candidate) - rail.scrollLeft);
    if (next < distance) {
      distance = next;
      index = candidate;
    }
  }
  return index;
}

export function HomeRail({ title, testId, ownerId, single = false, firstCardPreference, initializing = false, children }: {
  title: string;
  testId: string;
  ownerId?: string;
  single?: boolean;
  firstCardPreference?: string | null;
  initializing?: boolean;
  children: ReactNode;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const cards = Children.toArray(children);
  const cardIds = cards.map((card, index) => isValidElement(card) && card.key !== null ? String(card.key) : String(index));
  const cardOrder = JSON.stringify(cardIds);
  const trackId = `${testId}-track`;
  const key = `${ownerId ?? "guest"}:${testId}`;
  const [selection, setSelection] = useState(() => ({ owner: key, id: viewedCards.get(key) }));
  const priorPreference = useRef(firstCardPreference);
  const preferenceChanged = priorPreference.current !== firstCardPreference;
  const focused = useRef<{ element: HTMLElement; cardId: string } | null>(null);
  const scrollingTo = useRef<string | undefined>(undefined);
  const priorOrder = useRef(cardOrder);
  const savedCard = selection.owner === key ? selection.id : viewedCards.get(key);
  const active = preferenceChanged ? 0 : Math.max(0, cardIds.indexOf(savedCard ?? ""));
  const activeId = cardIds[active];

  useLayoutEffect(() => {
    const rail = railRef.current;
    const saved = positions.get(key);
    if (!rail || !saved || single) return;
    if (rail.clientWidth) {
      rail.scrollLeft = saved;
      return;
    }
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (!rail.clientWidth) return;
      rail.scrollLeft = saved;
      observer.disconnect();
    });
    observer.observe(rail);
    return () => observer.disconnect();
  }, [key, single]);

  useLayoutEffect(() => {
    priorPreference.current = firstCardPreference;
    const reordered = priorOrder.current !== cardOrder;
    priorOrder.current = cardOrder;
    const rail = railRef.current;
    if (!single || !rail || activeId === undefined) return;
    if (preferenceChanged || savedCard !== undefined || !initializing) {
      viewedCards.set(key, activeId);
      if (savedCard !== activeId || selection.owner !== key) setSelection({ owner: key, id: activeId });
    }

    function align() {
      if (!rail) return;
      rail.scrollLeft = cardOffset(rail, active);
    }
    if (reordered || preferenceChanged || scrollingTo.current !== activeId) align();
    scrollingTo.current = undefined;
    const previousFocus = focused.current;
    if (previousFocus && (document.activeElement === document.body || rail.contains(document.activeElement))) {
      if (previousFocus.cardId !== activeId || !rail.contains(previousFocus.element)) {
        focused.current = null;
        rail.focus({ preventScroll: true });
      } else if (document.activeElement !== previousFocus.element) {
        previousFocus.element.focus({ preventScroll: true });
      }
    }
    if (rail.clientWidth || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (!rail.clientWidth) return;
      align();
      observer.disconnect();
    });
    observer.observe(rail);
    return () => observer.disconnect();
  }, [active, activeId, cardOrder, firstCardPreference, initializing, key, preferenceChanged, savedCard, selection.owner, single]);

  function rememberCard(index: number) {
    const id = cardIds[index];
    if (id === undefined || id === savedCard) return;
    viewedCards.set(key, id);
    setSelection({ owner: key, id });
  }

  const select = (candidate: number) => {
    const rail = railRef.current;
    const index = Math.min(Math.max(0, candidate), cards.length - 1);
    if (!rail || index === active || index < 0) return;
    rail.scrollLeft = cardOffset(rail, index);
    rememberCard(index);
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
      <div id={trackId} ref={railRef} onKeyDown={navigateCards} onFocusCapture={event => {
        if (!single || !(event.target instanceof HTMLElement)) return;
        const cardId = event.target.closest<HTMLElement>("[data-carousel-card]")?.dataset.carouselCard;
        focused.current = cardId ? { element: event.target, cardId } : null;
        if (cardId) rememberCard(cardIds.indexOf(cardId));
      }} onBlurCapture={event => {
        if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) focused.current = null;
      }} onScroll={event => {
        const rail = event.currentTarget;
        if (!rail.clientWidth) return;
        if (!single) positions.set(key, rail.scrollLeft);
        else {
          const index = closestCard(rail);
          if (index !== active) {
            scrollingTo.current = cardIds[index];
            rememberCard(index);
          }
        }
      }} className={`relative flex min-w-0 gap-3 overflow-x-auto snap-x snap-mandatory pb-2 outline-none focus-visible:ring-2 focus-visible:ring-primary [&>*]:shrink-0 [&>*]:snap-start [&>*]:min-w-0 ${single ? "[&>*]:basis-full" : "[&>*]:basis-[86%]"}`} tabIndex={0} role="group" aria-label={`${title} cards`}>
        {single ? cards.map((card, index) => (
          <div key={cardIds[index]} data-carousel-card={cardIds[index]} role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${cards.length}`}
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
