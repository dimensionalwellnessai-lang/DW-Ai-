import { TogetherButton } from "@/components/together";
import { practice, scheduledActivityKind, scheduledAgendaPlan, scheduledSourceForAgendaItem, starter } from "@shared/together";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { localDate } from "@shared/life-os";
import { calendarAgendaItemHref } from "@/lib/calendar-view";
import { JourneyLink } from "@/lib/journey-navigation";
import { isRouteEnabled } from "@/routes/registry";
import {
  ids,
  fromNotes,
  advice,
  moves,
  video,
  timed,
  suggest,
  instructions,
  type Move,
} from "@shared/guided-workout";
import type { CycleAgendaItem } from "@shared/operating-cycle";
const path = "/api/operating-cycle/workouts";
type Entry = { move: Move; values: number[] };
type Log = { entries: Entry[]; effort: string; at: string };
export function RestClock() {
  const [until, set] = useState(0),
    [now, tick] = useState(Date.now);
  const remaining = Math.max(0, Math.ceil((until - now) / 1000));
  useEffect(() => {
    if (!remaining) return;
    const timer = setInterval(() => tick(Date.now()), 250);
    return () => clearInterval(timer);
  }, [until, !!remaining]);
  return (
    <div className="sticky top-0 z-10 bg-card p-2 flex flex-wrap gap-2 items-center border rounded-xl">
      <strong>Rest {remaining ? remaining + "s" : until ? "finished" : ""}</strong>
      {[30, 45, 60, 90].map((n) => (
        <Button
          key={n}
          size="sm"
          variant="outline"
          onClick={() => {
            tick(Date.now());
            set(Date.now() + 1000 * n);
          }}
        >
          {n}s
        </Button>
      ))}
      {!!until && (
        <Button size="sm" variant="ghost" onClick={() => set(0)}>
          Clear
        </Button>
      )}
    </div>
  );
}
export function GuidedWorkout() {
  const { user } = useAuth();
  return user ? <Practice key={user.id} owner={user.id} /> : <p>Sign in to view your workouts.</p>;
}
function Practice({ owner }: { owner: string }) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(i);
  }, []);
  const date = new URLSearchParams(location.search).get("date") || localDate(now, zone);
  const agenda = useQuery<{ items: CycleAgendaItem[] }>({
    queryKey: ["/api/operating-cycle", "agenda", owner, date, zone],
    queryFn: async () =>
      (
        await apiRequest(
          "GET",
          "/api/operating-cycle/agenda?" + new URLSearchParams({ date, timezone: zone })
        )
      ).json(),
    retry: false,
  });
  const history = useQuery<Log[]>({
    queryKey: [path, owner],
    queryFn: async () => (await apiRequest("GET", path)).json(),
    retry: false,
  });
  const sessions = agenda.data?.items.filter(item =>
    scheduledActivityKind(item.eventType) === "workout" || fromNotes(item.description ?? "").length > 0
  ) ?? [];
  const clock = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone: zone });
  const [custom, choose] = useState<Move[] | null>(null);
  const [goal, setGoal] = useState<"strength" | "walk" | "mobility">("strength");
  const [band, B] = useState(false),
    [floor, F] = useState(false),
    [chair, C] = useState(false);
  const [sets, S] = useState(1),
    [reps, R] = useState(8);
  const list = custom ?? [...new Set(sessions.flatMap((i) => fromNotes(i.description || "")))];
  const [values, record] = useState<Partial<Record<Move, number[]>>>({});
  const [effort, E] = useState("manageable");
  const [request, id] = useState(() => crypto.randomUUID());
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: async () =>
      apiRequest("POST", path, {
        requestId: request,
        effort,
        entries: ids
          .filter((k) => values[k]?.length)
          .map((move) => ({ move, values: values[move] })),
      }),
    onSuccess: () => {
      record({});
      id(crypto.randomUUID());
      client.invalidateQueries({ queryKey: [path, owner] });
      client.invalidateQueries({ queryKey: ["/api/workout-sessions"] });
    },
  });
  const draft = ids.filter((k) => values[k]?.length);
  return (
    <section className="space-y-4 text-sm">
      <h2 className="text-xl font-semibold">Guided movement · {date}</h2>
      <Link className="underline" href="/my-plan?view=learning">
        Becoming Me lessons
      </Link>{" "}
      ·{" "}
      <Link className="underline" href="/workout">
        Workout library & animations
      </Link>
      {agenda.isError ? (
        <p role="alert">Schedule unavailable. You can still choose a practice.</p>
      ) : agenda.isPending ? (
        <p>Checking schedule…</p>
      ) : !sessions.length ? (
        <p>No workouts found in the saved schedule. Choose a practice below.</p>
      ) : (
        <section className="space-y-2" aria-label="Scheduled workouts">
          {sessions.map(item => {
            const href = isRouteEnabled("/calendar") ? calendarAgendaItemHref(item) : undefined;
            const plan = href ? null : scheduledAgendaPlan({ ...item, scheduledSource: scheduledSourceForAgendaItem(item, zone) }, "workout");
            const time = new Date(item.start);
            const timeLabel = item.allDay ? "All day" : Number.isFinite(time.getTime()) ? clock.format(time) : "Time unavailable";
            return <article key={item.id} className="space-y-1 rounded-xl border p-3">
              <h3 className="font-medium break-words">{item.title}</h3>
              <p className="text-xs text-muted-foreground">{timeLabel}</p>
              {href && <JourneyLink className="inline-flex min-h-11 items-center text-sm text-primary" href={href} aria-label={`Open ${item.title} in Calendar (${timeLabel})`}>Open in Calendar</JourneyLink>}
              {plan && <TogetherButton label={`Guide ${item.title} with DW`} plan={plan} />}
              {item.description && <details><summary className="cursor-pointer">Saved instructions</summary><p className="whitespace-pre-wrap break-words">{item.description}</p></details>}
            </article>;
          })}
        </section>
      )}
      <p>
        Follow scheduled doses first. Alternatives are optional. Check supports and bands. Stop for
        pain or dizziness.
      </p>
      {history.data?.length ? (
        <p>
          Last reported effort · {history.data[0].effort}. {advice(history.data[0].effort)}
        </p>
      ) : null}
      <fieldset
        disabled={save.isPending || !!draft.length}
        className="p-3 border rounded-xl space-y-3"
      >
        <legend>Choose a practice</legend>
        <select
          className="bg-background"
          aria-label="Goal"
          value={goal}
          onChange={(e) => setGoal(e.target.value as typeof goal)}
        >
          <option value="strength">Strength</option>
          <option value="walk">Walking</option>
          <option value="mobility">Mobility</option>
        </select>
        <label className="block">
          <input type="checkbox" checked={chair} onChange={() => C(!chair)} /> Seated only
          (overrides goal)
        </label>
        <label className="block">
          <input type="checkbox" checked={band} onChange={() => B(!band)} /> Resistance band
          available
        </label>
        <label className="block">
          <input type="checkbox" checked={floor} onChange={() => F(!floor)} /> Comfortable with
          floor work
        </label>
        <label>
          Sets{" "}
          <select className="bg-background" value={sets} onChange={(e) => S(+e.target.value)}>
            {[1, 2, 3].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>{" "}
        <label>
          Reps{" "}
          <select className="bg-background" value={reps} onChange={(e) => R(+e.target.value)}>
            {[5, 6, 8, 10, 12].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <div className="flex gap-2 flex-wrap">
          <Button onClick={() => choose(suggest(goal, band, floor, chair))}>Build practice</Button>
          <Button variant="outline" onClick={() => choose(null)}>
            Use schedule
          </Button>
        </div>
        <details>
          <summary>Edit movements</summary>
          {ids.map((k) => (
            <label key={k} className="block py-1">
              <input
                type="checkbox"
                checked={list.includes(k)}
                onChange={() =>
                  choose(list.includes(k) ? list.filter((m) => m !== k) : [...list, k])
                }
              />{" "}
              {moves[k][0]}
            </label>
          ))}
        </details>
      </fieldset>
      <TogetherButton label="Practice with DW" plan={custom?.length ? practice(custom, sets, reps) : starter("workout")} />
      {custom && list.length > 0 && (
        <details>
          <summary>Schedule in DWAI with videos</summary>
          <Booking key={JSON.stringify([list, sets, reps])} list={list} sets={sets} reps={reps} />
          <textarea
            readOnly
            className="w-full bg-background h-40"
            value={instructions(list, sets, reps)}
          />
        </details>
      )}
      <RestClock />
      {list.map((k) => (
        <article key={k} className="rounded-xl border p-4 space-y-2">
          <Region move={k} />
          <h3 className="text-base font-semibold">
            {moves[k][0]}{" "}
            {custom && " · " + instructions([k], sets, reps).split("\n")[0].split(" · ")[1]}
          </h3>
          <a
            className="text-primary underline"
            target="_blank"
            rel="noopener noreferrer"
            href={video(k)}
          >
            Watch demonstration ↗
          </a>
          <p>
            {moves[k][1]} · {moves[k][2]}. Avoid {moves[k][3]}.
          </p>
          <SetEntry
            key={request + k}
            move={k}
            disabled={save.isPending}
            values={values[k] || []}
            change={(v) => {
              save.reset();
              record((old) => ({ ...old, [k]: v }));
            }}
          />
        </article>
      ))}
      {draft.length > 0 && (
        <div className="space-y-2">
          <p>
            Today’s actual activity ·{" "}
            {draft
              .map((k) => moves[k][0] + " " + values[k]?.join("/") + (timed(k) ? " min" : " reps"))
              .join(", ")}
          </p>
          <label>
            Effort{" "}
            <select
              disabled={save.isPending}
              className="bg-background"
              value={effort}
              onChange={(e) => E(e.target.value)}
            >
              {["easy", "manageable", "hard"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <Button disabled={save.isPending} onClick={() => save.mutate()}>
            Save performed activity
          </Button>
        </div>
      )}
      {save.isSuccess && <p role="status">Workout saved. Lesson progress stays separate.</p>}
      {save.isError && (
        <p role="alert">Unable to confirm save. Retry the same log or check history.</p>
      )}
      <details>
        <summary>Recent workout history</summary>
        {history.isError
          ? "History unavailable"
          : history.data?.map((item) => (
              <p key={item.at}>
                {new Date(item.at).toLocaleDateString()} · {item.effort} ·{" "}
                {item.entries
                  .map(
                    (e) =>
                      moves[e.move][0] +
                      " " +
                      e.values.join("/") +
                      (timed(e.move) ? " min" : " reps")
                  )
                  .join(", ")}
              </p>
            ))}
      </details>
    </section>
  );
}
function SetEntry({
  move,
  values,
  change,
  disabled,
}: {
  move: Move;
  values: number[];
  change: (n: number[]) => void;
  disabled: boolean;
}) {
  const [n, set] = useState("");
  const unit = timed(move) ? "minutes" : "reps";
  return (
    <fieldset disabled={disabled} className="flex gap-2 items-center flex-wrap">
      <label>
        Actual {unit}{" "}
        <input
          className="w-16 border rounded p-2 bg-background"
          type="number"
          min={1}
          max={180}
          value={n}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <Button
        size="sm"
        disabled={values.length >= 10 || !Number.isInteger(+n) || +n < 1 || +n > 180}
        onClick={() => {
          change([...values, +n]);
          set("");
        }}
      >
        Log {timed(move) ? "time" : "set"}
      </Button>
      {!!values.length && (
        <>
          <span>
            {values.join(" / ")} {unit}
          </span>
          <Button size="sm" variant="outline" onClick={() => change(values.slice(0, -1))}>
            Undo
          </Button>
        </>
      )}
    </fieldset>
  );
}

function Region({ move }: { move: Move }) {
  const areas: Record<Move, string> = {
    march: "thigh calf",
    chair: "thigh seat",
    row: "back arm",
    wall: "chest arm",
    bridge: "seat thigh",
    mini: "thigh seat",
    walk: "thigh calf",
    shoulder: "shoulder back",
    calf: "calf",
    press: "chest arm",
    cool: "shoulder back arm thigh calf chest seat",
    arm: "shoulder",
    bent: "back arm",
    curl: "arm",
    hinge: "seat thigh",
    knee: "thigh",
  };
  const active = areas[move].split(" ");
  const paint = (part: string) => (active.includes(part) ? "currentColor" : "#94a3b855");
  const rear = active.includes("back") || active.includes("seat") || move === "calf";
  return (
    <figure className="float-right text-primary text-center ml-2">
      <svg role="img" aria-label={moves[move][1]} width="50" height="92" viewBox="0 0 50 100">
        <circle cx="25" cy="9" r="8" fill="#94a3b855" />
        <path d="M13 22 Q25 15 37 22 L34 51 H16Z" fill="#94a3b855" />
        <path d="M13 23 Q25 18 37 23 L34 36 H16Z" fill={paint(rear ? "back" : "chest")} />
        <rect x="15" y="46" width="20" height="11" rx="4" fill={paint("seat")} />
        {[1, -1].map((x) => (
          <g key={x} transform={x === 1 ? "" : "translate(50 0) scale(-1 1)"}>
            <circle cx="12" cy="24" r="5" fill={paint("shoulder")} />
            <path d="M11 30L7 43" strokeWidth="7" stroke={paint("arm")} />
            <path d="M7 43L4 58" strokeWidth="5" stroke="#94a3b855" />
            <rect x="14" y="56" width="10" height="21" rx="4" fill={paint("thigh")} />
            <rect x="15" y="78" width="8" height="20" rx="4" fill={paint("calf")} />
          </g>
        ))}
      </svg>
      <figcaption className="text-xs">{rear ? "Back" : "Front"}</figcaption>
    </figure>
  );
}
function Booking({ list, sets, reps }: { list: Move[]; sets: number; reps: number }) {
  const [date, D] = useState(""),
    [minutes, M] = useState(20);
  const client = useQueryClient();
  const book = useMutation({
    mutationFn: async () =>
      apiRequest("POST", path + "/schedule", {
        start: new Date(date).toISOString(),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        minutes,
        list,
        sets,
        reps,
      }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["/api/operating-cycle"] });
      client.invalidateQueries({ queryKey: ["/api/calendar"] });
    },
  });
  return (
    <div className="space-y-2">
      <p>
        Check other calendars first. This only checks saved DWAI commitments and writes to your
        in-app calendar.
      </p>
      <fieldset disabled={book.isPending} className="flex flex-wrap gap-2">
        <input
          aria-label="Local workout start"
          className="bg-background"
          type="datetime-local"
          value={date}
          onChange={(e) => {
            D(e.target.value);
            book.reset();
          }}
        />
        <label>
          Minutes{" "}
          <input
            className="bg-background w-16"
            min={5}
            max={120}
            type="number"
            value={minutes}
            onChange={(e) => {
              M(+e.target.value);
              book.reset();
            }}
          />
        </label>
        <Button
          onClick={() => book.mutate()}
          disabled={
            !date ||
            book.isSuccess ||
            !(Date.parse(date) > Date.now()) ||
            minutes < 5 ||
            minutes > 120
          }
        >
          Add to DWAI calendar
        </Button>
      </fieldset>
      {book.isSuccess && <p role="status">Saved in DWAI.</p>}
      {book.isError && (
        <p role="alert">
          Booking unconfirmed. Check your schedule for conflicts or stale information before
          retrying.
        </p>
      )}
    </div>
  );
}
