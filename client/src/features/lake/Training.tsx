import { isBundledIOS } from "@/lib/bundled-ios";
import {useActivityCommands} from "@/components/together-media";
import {isMovementStop,movementStopAdvice} from "@shared/movement-stop";
import { WorkoutFocus, workoutDetails, workoutDate, loggedTime } from "@/features/lake/WorkoutRecords";
import { useEffect, useState, useRef } from "react";
import { useSearch } from "wouter";
import { Camera, ChevronRight, Dumbbell } from "lucide-react";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { JourneyLink, useJourneyNavigation } from "@/lib/journey-navigation";
import { useAuth } from "@/hooks/use-auth";
import { homeChatIntentHref } from "../home/home-chat-intent";
import { Scene, Tool, ReadAloud } from "./Scene";
import { CameraView, Scan } from "./Scan";
import { Movement } from "./Movement";
import { useSessions, useDevice, daysAgo } from "./data";
import { video } from "@shared/guided-workout";

const moves = {
  mini: [
    "Supported mini squat",
    "Bodyweight",
    "Hold a fixed support. Bend your knees just a little, keeping your heels down. Straighten slowly.",
  ],
  curl: [
    "Dumbbell curl",
    "Dumbbells · per hand",
    "Stand tall. Keep elbows close to your sides. Bend your elbows, then lower slowly without swinging.",
  ],
  press: [
    "Seated chest press",
    "Machine · stack setting",
    "Set handles at mid-chest according to the placard. Keep feet flat and back supported. Press without locking elbows. Return slowly.",
  ],
  row: [
    "Seated cable row",
    "Machine · stack setting",
    "Check the foot supports and cable attachment. Keep a tall, steady torso. Draw the handle toward your lower ribs and release slowly.",
  ],
};
type Move = keyof typeof moves;
type SetLog = { move: Move; reps: number; weight: number; unit: string };
type Draft = {
  sequence: Move[];
  logs: SetLog[];
  index: number;
  seconds: number;
  remote?: string;
  requestId?: string;
  guided: boolean;
};
const blank: Draft = { sequence: [], index: 0, logs: [], seconds: 0, guided: true };
const root = "/wellness/workouts";
export default function Training({ area }: { area: string }) {
  const nav = useJourneyNavigation(),
    { user } = useAuth(),
    sessions = useSessions();
  const [draft, save, storageError] = useDevice<Draft>("practice", blank);
  const [sequence, edit] = useState<Move[]>(
    new URLSearchParams(useSearch()).has("short") ? ["mini"] : ["mini", "curl"]
  );
  const [label, setLabel] = useDevice("machine-name", "");
  const machine: Move | null = /chest press/i.test(label)
    ? "press"
    : /seated (cable )?row/i.test(label)
      ? "row"
      : null;
  const [confirm, check] = useState(false);
  function begin(list: Move[], guided = true) {
    save({ ...blank, sequence: list, guided, requestId: crypto.randomUUID() });
    nav.open("/wellness/practice");
  }
  const resume =
    draft.sequence.length > 0 ? (
      <div className="dw-panel">
        <h3>Continue your session</h3>
        <small>{draft.logs.length} sets logged · paused on this device</small>
        <JourneyLink className="dw-primary" href="/wellness/practice">
          Resume with DW
        </JourneyLink>
      </div>
    ) : null;
  if (area === "history") return <History />;
  if (area === "practice") return <Practice draft={draft} save={save} failed={storageError} />;
  if (area === "machine")
    return (
      <Scene
        title="Which machine?"
        caption="Show DW the nameplate or enter its name."
        fallback={root}
      >
        {resume}
        <Scan
          purpose="machine"
          onRead={(s) => {
            setLabel(s);
            check(false);
          }}
        />
        <label>
          Machine name
          <input
            placeholder="e.g. Seated chest press"
            value={label}
            onChange={(e) => {
              setLabel(e.target.value);
              check(false);
            }}
          />
        </label>
        {machine ? (
          <div className="dw-panel">
            <span className="dw-kicker">Possible match</span>
            <h2>{moves[machine][0]}</h2>
            <p>{moves[machine][2]}</p>
            <small>
              Follow the machine’s instructions. Ask gym staff for help if anything is unclear.
              Start unloaded or with minimal resistance.
            </small>
            <label>
              <input type="checkbox" checked={confirm} onChange={(e) => check(e.target.checked)} />{" "}
              The nameplate and setup match.
            </label>
            <button
              disabled={!confirm || !!resume}
              className="dw-primary"
              onClick={() => begin([machine])}
            >
              Practice with DW
            </button>
          </div>
        ) : (
          <>
            <p>
              {label
                ? "No verified movement match for this machine. Check the placard or ask gym staff."
                : "Guided practice supports seated chest presses and seated cable rows."}
            </p>
            {label && (
              <button
                className="dw-chip"
                onClick={() =>
                  nav.open(
                    homeChatIntentHref(
                      user?.id,
                      "Help me find the manufacturer's instructions for " +
                        label +
                        ". If the model is unclear, ask before giving setup advice."
                    )
                  )
                }
              >
                Ask about this model
              </button>
            )}
          </>
        )}
      </Scene>
    );
  const recent = sessions.rows.find((s) => s.status === "completed");
  return (
    <Scene
      title="Workouts"
      caption="Practice at your pace, with or without equipment."
      fallback="/wellness/physical"
    >
      <div className="dw-line">
        <h2>My training</h2>
        <JourneyLink href="/wellness/history" className="flex items-center">
          History <ChevronRight size={17} />
        </JourneyLink>
      </div>
      <WorkoutFocus compact/>
      {resume ?? (
        <div className="dw-panel">
          <span className="dw-kicker">
            Build a session · {sequence.length} {sequence.length === 1 ? "movement" : "movements"}
          </span>
          <h3>{sequence.length > 1 ? "Strength fundamentals" : moves[sequence[0]][0]}</h3>
          {recent && <small>Most recent · {recent.title}</small>}
          <small>
            Start with a comfortable warm-up. Take breaks between sets. Stop if you feel pain.
          </small>
          {sequence.map((m, i) => (
            <div key={i} className="dw-stack">
              <div className="dw-line">
                <b>
                  {i + 1}. {moves[m][0]}
                </b>
                {sequence.length > 1 && (
                  <button
                    aria-label={"Remove " + moves[m][0]}
                    onClick={() => edit(sequence.filter((_, j) => i !== j))}
                  >
                    Remove
                  </button>
                )}
              </div>
              <small>{moves[m][1]}</small>
            </div>
          ))}
          <div className="dw-actions">
            <button className="dw-primary" onClick={() => begin(sequence)}>
              Start with DW
            </button>
            <button onClick={() => begin(sequence, false)}>On my own</button>
          </div>
        </div>
      )}
      <Tool
        title="Show DW a machine"
        note="Use the camera or enter a name"
        href="/wellness/machine"
        icon={<Camera />}
      />
      <h2>Exercise library</h2>
      {!resume &&
        (Object.keys(moves) as Move[]).map((m) => (
          <Tool
            key={m}
            title={moves[m][0]}
            icon={<Dumbbell />}
            note={moves[m][1] + " · " + (sequence.includes(m) ? "In your session" : "Tap to add")}
            action={() => {
              if (!sequence.includes(m)) edit([...sequence, m]);
            }}
          />
        ))}
      <Tool
        href="/workout"
        title="More workouts & plans"
        note="Your full library and workout builder"
      />
    </Scene>
  );
}

function Practice({
  draft,
  save,
  failed,
}: {
  draft: Draft;
  save: (value: Draft) => boolean;
  failed: boolean;
}) {
  const { user } = useAuth(),
    nav = useJourneyNavigation(),
    client = useQueryClient();
  const { rows } = useSessions();
  const m = draft.sequence[draft.index];
  const [since, start] = useState<number | null>(null),
    [now, tick] = useState(Date.now);
  const [reps, setReps] = useState(""),
    [weight, setWeight] = useState(""),
    [unit, setUnit] = useState("lb");
  const [rest, setRest] = useState(0),
    [discard, ask] = useState(false);
  const pending = useRef(draft.remote);
  const [requestId] = useState(() => draft.requestId ?? crypto.randomUUID());
  const seconds = draft.seconds + (since ? Math.max(0, Math.floor((now - since) / 1000)) : 0);
  const pause = () => {
    save({ ...draft, seconds });
    start(null);
  };
  useEffect(() => {
    if (!since && rest <= Date.now()) return;
    const id = setInterval(() => tick(Date.now()), 500);
    const hide = () => {
      if (document.hidden && since) pause();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [since, rest, seconds, draft, rest > now]);
  const finish = useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: async () => {
      if (!user || !draft.logs.length) throw Error();
      const groups = Array.from(new Set(draft.logs.map((l) => l.move)));
      if (!pending.current) {
        if (!save({ ...draft, seconds, requestId })) throw Error("Cannot store retry details");
        const result = await (
          await apiRequest("POST", "/api/workout-sessions", {
            title: groups.map((g) => moves[g][0]).join(" + "),
            sessionType: "strength",
            expectedOwner: user.id,
            requestId,
          })
        ).json();
        if (!result.id) throw Error();
        pending.current = result.id;
        save({ ...draft, seconds, requestId, remote: result.id });
      }
      const url = "/api/workout-sessions/" + encodeURIComponent(pending.current!);
      for (const [i, key] of groups.entries()) {
        const logs = draft.logs.filter((l) => l.move === key);
        await apiRequest("PUT", url + "/steps/" + i, {
          title: moves[key][0],
          stepType: "strength",
          completed: true,
          setsCompleted: logs.length,
          repsPerSet: JSON.stringify(logs.map((l) => l.reps)),
          // The shared analytics API uses kilograms. Keep original units in lakeSets.
          weightPerSet: JSON.stringify(
            logs.map((l) =>
              l.unit === "lb" ? Math.round(l.weight * 0.45359237 * 100) / 100 : l.weight
            )
          ),
          notes: logs.map((l) => l.weight + " " + l.unit).join(", "),
        });
      }
      await apiRequest("PATCH", url, {
        status: "completed",
        completedAt: new Date().toISOString(),
        durationSeconds: seconds,
        metadata: { lakeSets: draft.logs },
      });
    },
    onSuccess: () => {
      save(blank);
      client.invalidateQueries({ queryKey: ["/api/workout-sessions"] });
      client.invalidateQueries({ queryKey: ["/api/workout-sessions/analytics"] });
      nav.replace("/wellness/history");
    },
  });
  if (!m)
    return (
      <Scene title="Your practice" fallback={root}>
        <Tool href={root} title="Choose your workout" />
      </Scene>
    );
  const current = draft.logs.filter((l) => l.move === m);
  const previous = rows
    .filter((s) => s.status === "completed")
    .flatMap((s) => {
      const sets = (s.metadata as { lakeSets?: SetLog[] })?.lakeSets;
      return Array.isArray(sets) ? sets : [];
    })
    .find((s) => s.move === m);
  function change(index: number, sequence = draft.sequence) {
    save({ ...draft, index, sequence, seconds });
    start(null);
    setReps("");
    setWeight("");
    setRest(0);
  }
  const [halt,haltWith]=useState(""),[cue,cueWith]=useState("");
  const interrupt=(message:string)=>{
    pause();setRest(0);mic.L(false);haltWith(movementStopAdvice(message));cueWith("");
  };
  const mic=useActivityCommands(raw=>{
    const command=raw.toLowerCase().trim().replace(/^dw[, ]+/,"").replace(/[.!?]$/,"");
    if(isMovementStop(command))return interrupt(command);
    if(command==="pause"||command==="stop"){
      pause();setRest(0);cueWith("Timer paused. Your logged sets are here.");
    }else if(command==="start timer"||command==="resume timer"){
      if(!since&&!waiting){tick(Date.now());start(Date.now());cueWith("Timer running.")}
    }else if(command==="repeat"||command==="what do i do"){
      cueWith(moves[m][2]);
    }else cueWith("Try “DW, pause” or use the controls. Nothing was logged.");
  });
  const waiting = rest > now;
  if(halt)return <Scene title="Movement paused" caption={moves[m][0]} fallback={root}>
    <p role="alert">{halt}</p>
    <p>{draft.logs.length} sets logged. No new set was added.</p>
    {failed&&<p role="alert">Device storage unavailable. Keep this page open.</p>}
    <button className="dw-primary" onClick={()=>{if(save({...draft,seconds}))nav.back(root)}}>Save for later</button>
    <button onClick={()=>haltWith("")}>Review my session</button>
  </Scene>;
  return (
    <Scene
      title={moves[m][0]}
      caption={
        "Movement " + (draft.index + 1) + " of " + draft.sequence.length + " · " + moves[m][1]
      }
      fallback={root}
    >
      <div className="dw-line">
        <h2>Set {current.length + 1}</h2>
        <button
          className="dw-chip"
          onClick={() => {
            if (since) pause();
            else {
              tick(Date.now());
              start(Date.now());
            }
          }}
        >
          {since ? "Pause" : "Start timer"} · {Math.floor(seconds / 60)}:
          {String(seconds % 60).padStart(2, "0")}
        </button>
      </div>
      <progress
        aria-label="Exercises with a logged set"
        className="w-full"
        max={draft.sequence.length}
        value={draft.sequence.filter((key) => draft.logs.some((l) => l.move === key)).length}
      />
      {failed && <small role="alert">Device storage unavailable. Don’t leave before saving.</small>}
      {draft.guided && (
        <>
          <Movement motion={m} />
          <p>{moves[m][2]}</p>
          <div className="dw-actions">
            <ReadAloud text={moves[m][2]} label="Hear cues" />
            <button aria-pressed={mic.listen} onClick={()=>{mic.clear();mic.L(!mic.listen)}}>{mic.listen?"Stop listening":"Enable voice commands"}</button>
            <button onClick={()=>interrupt("This hurts")}>Something hurts</button>
            {m === "mini" && (
              <a target="_blank" rel="noreferrer" href={video("mini")}>
                Watch a demo
              </a>
            )}
          </div>
          {mic.error&&<p role="alert">{mic.error}</p>}
          {mic.listen&&<small role="status">Listening on device. Say “DW, pause”, “DW, start timer” or “DW, this hurts”. Use the controls if I miss you.</small>}
          {cue&&<p role="status">{cue}</p>}
          <small>
            {m === "mini" || m === "curl"
              ? "Optional on-device rep estimates. Video stays here. Check counts before logging."
              : "Camera mirror only. DW can’t assess this machine’s setup or your form."}
          </small>
          <CameraView key={m} setNumber={draft.logs.length} move={m === "mini" || m === "curl" ? m : undefined} />
        </>
      )}
      <div className="dw-panel">
        {previous && (
          <small>
            Last recorded · {previous.reps} reps{" "}
            {previous.weight ? "at " + previous.weight + " " + previous.unit : ""}
          </small>
        )}
        <label>
          Reps completed
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max="999"
            value={reps}
            onChange={(e) => setReps(e.target.value)}
          />
        </label>
        {m !== "mini" && (
          <div className="dw-grid">
            <label>
              {m === "curl" ? "Per hand" : "Load"}
              <input
                value={weight}
                type="number"
                inputMode="decimal"
                min="0"
                onChange={(e) => setWeight(e.target.value)}
              />
            </label>
            <label>
              Units
              <select value={unit} onChange={(e) => setUnit(e.target.value)}>
                <option>lb</option>
                <option>kg</option>
              </select>
            </label>
          </div>
        )}
        <button
          className="dw-primary"
          disabled={
            finish.isPending ||
            !Number.isInteger(+reps) ||
            +reps < 1 ||
            +reps > 999 ||
            (m !== "mini" && (!weight || +weight < 0 || +weight > 3000))
          }
          onClick={() => {
            save({
              ...draft,
              logs: [
                ...draft.logs,
                { move: m, reps: +reps, weight: m === "mini" ? 0 : +weight, unit },
              ],
              seconds,
            });
            start(null);
            setReps("");
            tick(Date.now());
            setRest(Date.now() + 60000);
          }}
        >
          Log set
        </button>
        {waiting && (
          <button className="dw-chip" onClick={() => setRest(0)}>
            Rest · {Math.ceil((rest - now) / 1000)} s · Skip
          </button>
        )}
        {draft.logs.map((log, i) => (
          <small key={i}>
            {moves[log.move][0]} · {log.reps} {log.reps === 1 ? "rep" : "reps"}{" "}
            {log.weight ? "· " + log.weight + " " + log.unit : ""}
          </small>
        ))}
        {draft.logs.length > 0 && (
          <button
            disabled={finish.isPending}
            onClick={() => save({ ...draft, logs: draft.logs.slice(0, -1) })}
          >
            Undo last set
          </button>
        )}
      </div>
      <label>
        Move to
        <select value={draft.index} onChange={(e) => change(+e.target.value)}>
          {draft.sequence.map((k, i) => (
            <option value={i} key={k}>
              {i + 1} · {moves[k][0]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Swap this movement
        <select
          value={m}
          onChange={(e) =>
            change(
              draft.index,
              draft.sequence.map((k, i) => (i === draft.index ? (e.target.value as Move) : k))
            )
          }
        >
          {(Object.keys(moves) as Move[])
            .filter((k) => m === k || !draft.sequence.includes(k))
            .map((k) => (
              <option key={k} value={k}>
                {moves[k][0]}
              </option>
            ))}
        </select>
      </label>
      <div className="dw-actions">
        {draft.index + 1 < draft.sequence.length && (
          <button onClick={() => change(draft.index + 1)}>Next movement</button>
        )}
        <button
          onClick={() => {
            pause();
            nav.back(root);
          }}
        >
          Save for later
        </button>
        {user ? (
          <button
            className="dw-primary"
            disabled={!draft.logs.length || finish.isPending}
            onClick={() => {
              pause();
              finish.mutate();
            }}
          >
            {finish.isPending ? "Saving…" : "Finish & save"}
          </button>
        ) : isBundledIOS() ? (
          <small>Practice only. This session won’t sync to workout history.</small>
        ) : (
          <JourneyLink href="/login?returnTo=%2Fwellness%2Fworkouts">Sign in for workout history</JourneyLink>
        )}
      </div>
      {finish.isError && (
        <small role="alert">Couldn’t confirm all sets. Your draft is here. Retry to finish.</small>
      )}
      <button
        disabled={finish.isPending}
        className="py-2"
        onClick={() => {
          if (discard) {
            save(blank);
            nav.replace(root);
          } else ask(true);
        }}
      >
        {discard ? "Confirm discard" : "Discard practice"}
      </button>
    </Scene>
  );
}

function History() {
  const selectedId=new URLSearchParams(useSearch()).get("record");
  const [range, choose] = useState(0);
  const sessions = useSessions();
  const complete = sessions.rows.filter((s) => s.status === "completed" && s.startedAt);
  const periods = Array.from({ length: range ? 6 : 7 }, (_, i) => {
    const start = daysAgo(range === 0 ? 6 - i : 0);
    if (range === 1) {
      start.setDate(1);
      start.setMonth(start.getMonth() - 5 + i);
    }
    if (range === 2) start.setFullYear(start.getFullYear() - 5 + i, 0, 1);
    const end = new Date(start);
    if (!range) end.setDate(end.getDate() + 1);
    else if (range === 1) end.setMonth(end.getMonth() + 1);
    else end.setFullYear(end.getFullYear() + 1);
    const items = complete.filter(
      (s) => +workoutDate(s) >= +start && +workoutDate(s) < +end
    );
    const label = start.toLocaleDateString(
      undefined,
      range === 0 ? { weekday: "short" } : range === 1 ? { month: "short" } : { year: "numeric" }
    );
    return { items, label };
  });
  const max = Math.max(1, ...periods.map((p) => p.items.length));
  const [selected, select] = useState(-1);
  const list =
    selectedId && selected < 0 && range===0 ? complete.filter(s=>s.id===selectedId) : selected < 0
      ? periods
          .flatMap((p) => p.items)
          .sort((a, b) => +new Date(b.startedAt!) - +new Date(a.startedAt!))
      : periods[selected].items;
  return (
    <Scene
      title="Your progress"
      caption="Completed sessions from your workout history."
      fallback={root}
    >
      <div className="dw-actions">
        {["Week", "Months", "Years"].map((r, i) => (
          <button
            key={r}
            aria-pressed={range === i}
            onClick={() => {
              choose(i);
              select(-1);
            }}
          >
            {r}
          </button>
        ))}
      </div>
      <div className="dw-stats !gap-1 items-end">
        {periods.map(({ items, label }, i) => (
          <button
            key={i}
            aria-pressed={selected === i}
            className="grid gap-2 justify-items-center flex-1"
            onClick={() => select(i === selected ? -1 : i)}
          >
            {items.length}
            <span
              className="block rounded-md w-5"
              style={{
                height: 4 + (items.length / max) * 88,
                background: selected === i ? "#ffc598" : "#96e5c4",
              }}
            />
            <small>{label}</small>
          </button>
        ))}
      </div>
      {selectedId&&<JourneyLink href="/wellness/history">Show all sessions</JourneyLink>}
      <small>Tap a period to filter. Includes completed records only.</small>
      <h2>
        {list.length} {list.length === 1 ? "session" : "sessions"}
        {list.some((s) => !!s.durationSeconds) &&
          " · " + loggedTime(list.reduce((v, s) => v + (s.durationSeconds ?? 0), 0)) + " logged"}
      </h2>
      {sessions.isError && (
        <button onClick={() => sessions.refetch()}>History unavailable · Retry</button>
      )}
      {list.map((s) => (
        <details key={s.id} open={s.id===selectedId} data-testid="training-record">
          <summary className="cursor-pointer">
            {s.title} · {workoutDate(s).toLocaleDateString()}
          </summary>
          {workoutDetails(s).sets.length ? workoutDetails(s).sets.map((set,i)=>
            <p key={i}>{set.title} · {set.reps?set.reps+" reps":set.seconds+" sec"}{set.load!=null?" · "+set.load+" "+set.unit:""}</p>
          ) : Array.isArray((s.metadata as any)?.lakeSets) ? (
            ((s.metadata as any).lakeSets as SetLog[]).map((l, i) => (
              <p key={i}>
                {moves[l.move]?.[0]} · {l.reps} reps{" "}
                {l.weight ? "· " + l.weight + " " + l.unit : ""}
              </p>
            ))
          ) : (
            <p>{s.notes || "No set details recorded here."}</p>
          )}
        </details>
      ))}
      <Tool
        href="/workout/analytics"
        title="Training analytics"
        note="Explore personal records and weekly volume"
      />
      <Tool href={root} title="Open workouts" />
    </Scene>
  );
}
