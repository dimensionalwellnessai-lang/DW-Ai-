import { useRef, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

export function HomeRail({ title, testId, children }: { title: string; testId: string; children: ReactNode }) {
  const railRef = useRef<HTMLDivElement>(null);
  const move = (direction: number) => {
    const rail = railRef.current;
    if (rail) rail.scrollBy({ left: direction * rail.clientWidth * .88, behavior: "auto" });
  };
  return (
    <section aria-label={title} data-testid={testId} className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold">{title}</h2>
        <div className="flex gap-1">
          <button type="button" aria-label={`Previous card: ${title}`} className="w-11 h-11 rounded-full border border-border flex items-center justify-center" onClick={() => move(-1)}><ChevronRight className="h-4 w-4 rotate-180" /></button>
          <button type="button" aria-label={`Next card: ${title}`} className="w-11 h-11 rounded-full border border-border flex items-center justify-center" onClick={() => move(1)}><ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>
      <div ref={railRef} className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 [&>*]:basis-[86%] [&>*]:shrink-0 [&>*]:snap-start [&>*]:min-w-0" tabIndex={0} aria-label={`${title} cards`}>
        {children}
      </div>
    </section>
  );
}
