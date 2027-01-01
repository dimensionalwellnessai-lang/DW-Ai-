import { useRef, type KeyboardEvent } from "react";
import { useLocation, useSearch } from "wouter";
import { calendarViewHref, calendarViews, readCalendarView, type CalendarViewMode } from "@/lib/calendar-view";

const labels: Record<CalendarViewMode, string> = {
  agenda: "Agenda",
  day: "Day",
  week: "Week",
  month: "Month",
  events: "Events",
};

export function CalendarViewNav({ active, onChange, panelId }: {
  active: CalendarViewMode;
  onChange?: (mode: CalendarViewMode) => void;
  panelId?: string;
}) {
  const [, navigate] = useLocation();
  const search = useSearch();
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);

  function choose(mode: CalendarViewMode) {
    if (onChange) onChange(mode);
    else navigate(calendarViewHref(mode, readCalendarView(search).date), { replace: true });
  }

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = calendarViews.length - 1;
    const next = {
      ArrowLeft: index === 0 ? last : index - 1,
      ArrowRight: index === last ? 0 : index + 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    tabs.current[next]?.focus();
    choose(calendarViews[next]);
  }

  return (
    <div className="grid grid-cols-5 border-b border-border/60" role="tablist" aria-label="Calendar view" data-testid="calendar-view-nav">
      {calendarViews.map((view, index) => (
        <button
          key={view}
          ref={element => { tabs.current[index] = element; }}
          type="button"
          role="tab"
          id={panelId ? "calendar-tab-" + view : undefined}
          aria-controls={panelId}
          aria-selected={active === view}
          tabIndex={active === view ? 0 : -1}
          onClick={() => choose(view)}
          onKeyDown={event => moveFocus(event, index)}
          className={`min-h-11 min-w-0 border-b-2 px-0.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
            active === view ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
          data-testid={"calendar-view-" + view}
        >
          {labels[view]}
        </button>
      ))}
    </div>
  );
}
