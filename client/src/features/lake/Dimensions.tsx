import { isBundledIOS } from "@/lib/bundled-ios";
import { DimensionPlan } from "@/features/lake/DimensionPlan";
import { WorkoutFocus, workoutDetails, workoutDate } from "@/features/lake/WorkoutRecords";
import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { usePageMeta } from "@/hooks/use-page-meta";
import { useScheduleAgenda } from "@/hooks/use-life-projections";
import { useSupportExperience } from "@/hooks/use-support-experience";
import { JourneyLink, useJourneyNavigation } from "@/lib/journey-navigation";
import { calendarLocalDate, calendarViewHref } from "@/lib/calendar-view";
import {
  Activity,
  Heart,
  Brain,
  Users,
  Sun,
  Briefcase,
  Wallet,
  Leaf,
  Dumbbell,
  Wind,
  Utensils,
  ScanLine,
  Moon,
  Watch,
  ChevronRight,
} from "lucide-react";
import { Scene, Tool } from "./Scene";
import { useSessions, useHealth, useMeals, lastWeek } from "./data";
import { homeChatIntentHref } from "../home/home-chat-intent";
import Food, { foodRoutes } from "./Food";
import Training from "./Training";

const dimensions = [
  [
    "physical",
    "Physical",
    "Movement, food, sleep and recovery",
    Activity,
    "#a0efc8",
    [
      ["Workouts", "/wellness/workouts"],
      ["Food & meals", "/wellness/food"],
    ],
  ],
  [
    "emotional",
    "Emotional",
    "Understand a feeling or make room to pause",
    Heart,
    "#ffa2b0",
    [
      ["Check in", "/mood-tracker"],
      ["Reflect in your journal", "/journal"],
      ["Find a moment of calm", "/recovery"],
    ],
  ],
  [
    "intellectual",
    "Intellectual",
    "Learn a skill and practice it in real life",
    Brain,
    "#95d6fa",
    [
      ["Becoming Me", "/my-plan?view=learning"],
      ["Explore new topics", "/feed"],
      ["Your library", "/library"],
    ],
  ],
  [
    "social",
    "Social",
    "Make time for the people you care about",
    Users,
    "#ffdfa3",
    [
      ["Relationships", "/relationships"],
      ["Make plans", "/calendar?view=week"],
      ["Community", "/community"],
    ],
  ],
  [
    "spiritual",
    "Spiritual",
    "Explore meaning, values and rituals",
    Sun,
    "#cfabfa",
    [
      ["Spiritual practices", "/spiritual"],
      ["Cosmic · Astrology", "/cosmic"],
      ["Explore your values", "/values-rules-profile"],
    ],
  ],
  [
    "occupational",
    "Occupational",
    "Balance your commitments and career goals",
    Briefcase,
    "#ffb58f",
    [
      ["Review your week", "/calendar?view=week"],
      ["Work on a project", "/projects"],
      ["Practice a skill", "/my-plan?view=learning"],
    ],
  ],
  [
    "financial",
    "Financial",
    "Understand spending and plan your next goal",
    Wallet,
    "#95dfeb",
    [
      ["Budgets and spending", "/finances"],
      ["Master Life Plan", "/my-life"],
      ["Your goals", "/goals"],
    ],
  ],
  [
    "environmental",
    "Environmental",
    "Create a space that works for you",
    Leaf,
    "#c8ec92",
    [
      ["Organize a room", "/tasks"],
      ["Build a home routine", "/routines"],
      ["Shop from a list", "/wellness/groceries"],
    ],
  ],
] as const;

function Physical() {
  const { user } = useAuth(),
    nav = useJourneyNavigation();
  const support = useSupportExperience(user?.id),
    sessions = useSessions(),
    health = useHealth(),
    meals = useMeals();
  const week = health.rows.filter((m) => lastWeek(m.loggedDate));
  const sleep = week.filter((m) => m.sleepHours != null);
  const steps = week.filter((m) => m.steps != null);
  const done = sessions.rows.filter(
    (s) => s.status === "completed" && lastWeek(calendarLocalDate(workoutDate(s)))
  );
  const food = meals.rows.filter(
    (m) => m.loggedAt && lastWeek(calendarLocalDate(new Date(m.loggedAt)))
  );
  const today = useScheduleAgenda(user?.id, calendarLocalDate(new Date()));
  const workout = today.data?.items.find(
    (i) => !i.completed && !i.taskCompleted && Date.parse(i.end) > Date.now() && (i.eventType==="workout" || /workout|training|gym|strength/i.test(i.title))
  );
  const [chosenPlace, set] = useState<"home" | "gym">();
  const place = chosenPlace ?? (workout && /gym/i.test(workout.title) ? "gym" : "home");
  const [short, trim] = useState(false);
  const active = sessions.rows.find((s) => s.status === "in_progress");
  const nextWorkout =
    active?.title ?? workout?.title ?? (done.length ? done[0].title : "Choose a first session");
  const stats = [
    [sessions.isSuccess ? String(done.length) : "—", done.length===1?"workout":"workouts"],
    [
      sleep.length
        ? (sleep.reduce((n, m) => n + m.sleepHours!, 0) / sleep.length).toFixed(1) + " h"
        : "—",
      "avg. sleep",
    ],
    [steps.length ? steps.reduce((n, m) => n + m.steps!, 0).toLocaleString() : "—", "steps"],
  ];
  const tips = [
    ["Workouts", nextWorkout, Dumbbell, "/wellness/workouts"],
    [
      "Recovery",
      done.length ? "Unwind after " + done[0].title : "Find a short reset",
      Wind,
      "/recovery",
    ],
    [
      "Food & meals",
      food.length ? food.length + " meals logged in 7 days" : "Plan from what’s at home",
      Utensils,
      "/wellness/food",
    ],
    ["Body scan", "Choose what to share with DW", ScanLine, "/talk?bodyScan=1"],
    [
      "Sleep",
      sleep.length
        ? sleep[0].sleepHours + " h · " + sleep[0].loggedDate
        : "Build a wind-down routine",
      Moon,
      "/systems/wind-down",
    ],
    [
      "Health data",
      health.rows.length
        ? "Latest entry · " + health.rows[0].loggedDate
        : "Connect a device or add data",
      Watch,
      "/health-data",
    ],
  ] as const;
  const plan =
    place === "home"
      ? short
        ? "One supported movement"
        : "Warm-up and bodyweight practice"
      : "Check the machine and practice one set";
  return (
    <Scene title="Physical" caption="Movement, food, sleep and recovery.">
      <div className="dw-line">
        <h2>Last 7 days</h2>
        <JourneyLink href="/wellness/history" className="flex items-center">
          History <ChevronRight size={17} />
        </JourneyLink>
      </div>
      <WorkoutFocus compact/>
      <div className="dw-stats">
        {stats.map(([v, label]) => (
          <div key={label}>
            <b className="dw-stat">{v}</b>
            <small>{label}</small>
          </div>
        ))}
      </div>
      {(!user || sessions.isError || health.isError || !steps.length || !sleep.length) && (
        <small>
          {!user
            ? isBundledIOS() ? "Synced progress isn’t available in device mode." : <JourneyLink className="underline" href="/login?returnTo=%2Fwellness%2Fphysical">Sign in to see your recorded progress.</JourneyLink>
            : sessions.isError || health.isError
              ? <>Some records couldn’t load. <button className="min-h-11 underline" onClick={() => {
                if (sessions.isError) void sessions.refetch();
                if (health.isError) void health.refetch();
              }}>Retry</button></>
              : "A dash means no reading yet. Totals use recorded days only."}
        </small>
      )}
      <DimensionPlan area="physical"/>
      {(!user || (support.verified && !support.quiet)) && (
        <div className="dw-panel">
          <span className="dw-kicker">
            {workout ? "Optional alternatives" : "A plan to try"}
          </span>
          <h3>{workout ? "Try a different activity" : "Move, eat, unwind"}</h3>
          <div className="dw-actions">
            <button aria-pressed={place === "home"} onClick={() => set("home")}>
              At home
            </button>
            <button aria-pressed={place === "gym"} onClick={() => set("gym")}>
              At the gym
            </button>
            {place === "home" && (
              <button aria-pressed={short} onClick={() => trim(!short)}>
                Shorter
              </button>
            )}
          </div>
          <JourneyLink
            href={
              place === "gym"
                ? "/wellness/machine"
                : "/wellness/workouts" + (short ? "?short=1" : "")
            }
          >
            {plan} ›
          </JourneyLink>
          <JourneyLink href="/wellness/kitchen">Find a meal in your kitchen ›</JourneyLink>
          <JourneyLink href="/systems/wind-down">Wind down before bed ›</JourneyLink>
          <small>Preview only. Your calendar hasn’t changed.</small>
          <div className="dw-actions">
            <button
              onClick={() =>
                nav.open(
                  homeChatIntentHref(
                    user?.id,
                    "Help me fit " +
                      plan.toLowerCase() +
                      ", a meal and wind-down time around today’s commitments. Show me the plan before scheduling."
                  )
                )
              }
            >
              Adjust with DW
            </button>
            <JourneyLink href={calendarViewHref("day")}>Review day</JourneyLink>
          </div>
        </div>
      )}
      <h2>Your tools</h2>
      <div className="dw-grid">
        {tips.map(([title, note, Icon, href]) => (
          <Tool key={href} title={title} note={note} icon={<Icon />} href={href} />
        ))}
      </div>
      <h2>Learn with DW</h2>
      <Tool
        title="Explore movement, rest and nutrition"
        note="Choose how you’d like to learn"
        href="/feed"
      />
    </Scene>
  );
}
export default function LifeSpace() {
  const [path] = useLocation(),
    id = path.split("/")[2],
    current = dimensions.find((d) => d[0] === id);
  const { user } = useAuth(),
    nav = useJourneyNavigation();
  usePageMeta(current?.[1] ?? "Your dimensions", "Explore your wellness with DW");
  if (id === "physical") return <Physical />;
  if (foodRoutes.includes(id)) return <Food key={id} area={id} />;
  if (["history", "workouts", "machine", "practice"].includes(id))
    return <Training key={id} area={id} />;
  if (current)
    return (
      <Scene title={current[1]} caption={current[2]}>
        <DimensionPlan area={current[0]} key={current[0]}/>
        <h2>Explore {current[1].toLowerCase()} wellness</h2>
        {current[5].map(([label, href]) => (
          <Tool key={href} title={label} icon={<ChevronRight />} href={href} />
        ))}
        <div className="dw-panel">
          <h3>See how things connect</h3>
          <p>Choose a goal and explore what it could change in your day.</p>
          <button
            className="dw-chip"
            onClick={() =>
              nav.open(
                homeChatIntentHref(
                  user?.id,
                  "Help me with " +
                    current[1].toLowerCase() +
                    " wellness. Ask about one real situation, consider how it affects other parts of my life and help me choose a practical next step."
                )
              )
            }
          >
            Think it through with DW
          </button>
        </div>
      </Scene>
    );
  return (
    <Scene
      title="Explore your life"
      caption="Eight dimensions. Start wherever you like."
      fallback="/command-center"
    >
      <div className="dw-grid">
        {dimensions.map(([id, title, note, Icon, color]) => (
          <Tool
            key={id}
            title={title}
            note={note}
            icon={<Icon style={{ color }} />}
            href={"/wellness/" + id}
          />
        ))}
      </div>
      <Tool title="Your Master Life Plan" note="See how your goals fit together" href="/my-life" />
      <Tool
        title="Review your week"
        note="Reflect on what worked and adjust what’s next"
        href="/weekly-review"
      />
    </Scene>
  );
}
