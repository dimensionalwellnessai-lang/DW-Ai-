import { calendarEventHref, calendarViewHref, readCalendarView } from "./calendar-view";
import { describe, expect, it } from "vitest";
import { calendarActivityHref, calendarDate, calendarDayHref } from "./calendar-activity";

describe("calendar activity navigation", () => {
  it("keeps the authored learning or movement view intact", () => {
    const route = "/my-plan?view=learning&date=2026-12-29#lesson";
    expect(calendarActivityHref({ linkedRoute: route, linkedId: "lesson-id" })).toBe(route);
  });

  it("passes an encoded selection to a destination that reads it", () => {
    expect(calendarActivityHref({
      linkedRoute: "/workout?mode=guided#details",
      linkedType: "workout",
      linkedId: "Strength & 100%",
    })).toBe("/workout?mode=guided&selected=Strength+%26+100%25#details");
    expect(calendarActivityHref({ linkedType: "routine", linkedId: "routine-7" })).toBe(
      "/routines?selected=routine-7",
    );
  });

  it("preserves authored selections and repairs historical route names", () => {
    expect(calendarActivityHref({
      linkedRoute: "/routines?selected=saved#details",
      linkedId: "new",
    })).toBe("/routines?selected=saved#details");
    expect(calendarActivityHref({ linkedRoute: "/talk-it-out?mode=listen" })).toBe(
      "/talk?mode=listen",
    );
    expect(calendarActivityHref({
      linkedRoute: "/workouts",
      linkedType: "workout",
      linkedId: "exercise-id",
    })).toBe("/workout");
  });

  it("keeps external and unsupported links out of the in-app activity handoff", () => {
    expect(calendarActivityHref({ linkedRoute: "//example.org/workout" })).toBeUndefined();
    expect(calendarActivityHref({ linkedType: "none" })).toBeUndefined();
  });

  it("opens the actual local date and exact event ID", () => {
    expect(calendarDayHref(new Date(2026, 11, 28, 22), "id&2")).toBe(
      "/daily-schedule?date=2026-12-28&selected=id%262",
    );
    expect(calendarDate("2026-12-28")?.getDate()).toBe(28);
    expect(calendarDate("2026-12-28 09:00:00")?.getHours()).toBe(9);
    expect(calendarDate("2026-02-30")).toBeNull();
    expect(calendarDate("09:15")).toBeNull();
  });
});

describe("Calendar workspace links", () => {
  const day = new Date(2026, 11, 30, 13);
  it("opens Agenda on an undated Calendar entry and safely handles invalid queries", () => {
    expect(readCalendarView("", day)).toMatchObject({ view: "agenda", date: day, showingEvent: false });
    expect(readCalendarView("view=nope&date=2026-02-30", day)).toMatchObject({ view: "agenda", date: day });
  });

  it("round trips the event identity and the Calendar view it came from", () => {
    const href = calendarEventHref("activity&1", day, "week");
    const state = readCalendarView(href.split("?")[1]);
    expect(state).toMatchObject({ eventId: "activity&1", showingEvent: true, view: "events", returnView: "week" });
    expect(calendarViewHref(state.returnView, state.date)).toBe("/calendar?view=week&date=2026-12-30");
  });
});
