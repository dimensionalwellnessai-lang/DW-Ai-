import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/queryClient";
import { JourneyLink, useJourneyNavigation } from "@/lib/journey-navigation";
import { homeChatIntentHref } from "../home/home-chat-intent";
import { useRecords } from "./data";
import type { Task } from "@shared/schema";
import { useDevice } from "./data";

const ideas = {
  physical: ["Take a short walk after lunch", "emotional"],
  emotional: ["Write down one thing I can set aside tonight", "physical"],
  intellectual: ["Try one idea from a lesson at work", "occupational"],
  social: ["Invite a friend for a walk", "physical"],
  spiritual: ["Make five minutes for a quiet reflection", "emotional"],
  occupational: ["Protect 15 minutes to start a project", "intellectual"],
  financial: ["Check the next bill against my weekly plan", "occupational"],
  environmental: ["Clear one surface before bed", "emotional"],
} as const;
export type DimensionKey = keyof typeof ideas;
const keys = Object.keys(ideas) as DimensionKey[];
type Draft = { title: string; related: string; id: string };
export function DimensionPlan({ area }: { area?: DimensionKey }) {
  const { user } = useAuth();
  const tasks = useRecords<Task>("/api/tasks");
  const client = useQueryClient(),
    nav = useJourneyNavigation();
  const [editing, edit] = useState(false);
  const [draft, setDraft, failed] = useDevice<Draft>("action-" + (area ?? "all"), {
    title: "",
    related: "",
    id: "",
  });
  const mine = tasks.rows.filter((t) =>
    t.dimensionTags?.some((tag) => (area ? tag === area : keys.includes(tag as DimensionKey)))
  );
  const open = mine.filter((t) => !t.isCompleted);
  const done = mine.filter((t) => t.isCompleted);
  const rows = [...open, ...done];
  const already =
    draft.id &&
    mine.some((t) => t.title === draft.title.trim() && t.dimensionTags?.includes(area ?? ""));
  const save = useMutation({
    retry: false,
    networkMode: "always",
    mutationFn: async () => {
      if (!area || !user || !navigator.onLine) throw Error("offline");
      const result = await (
        await apiRequest("POST", "/api/tasks", {
          title: draft.title.trim(),
          expectedOwner: user.id,
          requestId: draft.id,
          dimensionTags: [area, ...(draft.related ? [draft.related] : [])],
        })
      ).json();
      if (!result.id || result.userId !== user.id) throw Error("Account changed");
    },
    onSuccess: async () => {
      setDraft({ title: "", related: "", id: "" });
      edit(false);
      await client.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
  });
  if (!user)
    return area ? (
      <button
        className="dw-chip"
        onClick={() => nav.open(homeChatIntentHref(undefined, ideas[area][0]))}
      >
        Explore an idea with DW
      </button>
    ) : null;
  const retry = tasks.isError || tasks.fetchStatus === "paused";
  function start() {
    if (!draft.id || already)
      setDraft({ title: ideas[area!][0], related: "", id: crypto.randomUUID() });
    edit(true);
  }
  function row(t: Task) {
    return (
      <JourneyLink
        key={t.id}
        className="grid gap-1 py-3 border-b border-current/15"
        href={"/tasks?selected=" + encodeURIComponent(t.id)}
      >
        <span className="break-words">{t.title} ›</span>
        <small className="capitalize">
          {t.isCompleted ? "Done" : "Open"} · {t.dimensionTags?.join(" + ")}
        </small>
      </JourneyLink>
    );
  }
  return (
    <section className="dw-plan-step" aria-label="Steps in my plan">
      <h2>{area ? "My next step" : "Across my eight dimensions"}</h2>
      {retry ? (
        <button onClick={() => tasks.refetch()}>Can’t load steps · Retry</button>
      ) : tasks.isLoading ? (
        <p role="status">Loading saved steps…</p>
      ) : (
        <>
          {rows.length > 0 ? (
            <>
              <p>
                {done.length} of {rows.length} complete
              </p>
              {rows.slice(0, 2).map(row)}
              {rows.length > 2 && (
                <details>
                  <summary>Show {rows.length - 2} more</summary>
                  {rows.slice(2).map(row)}
                </details>
              )}
            </>
          ) : !area ? (
            <p>Choose a dimension to add a step. A step can support two areas at once.</p>
          ) : null}
          {area &&
            (editing ? (
              <fieldset disabled={save.isPending} className="grid gap-2">
                <label>
                  One thing I want to do
                  <textarea
                    maxLength={220}
                    value={draft.title}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  />
                </label>
                <label>
                  Also helps (optional)
                  <select
                    value={draft.related}
                    onChange={(e) => setDraft({ ...draft, related: e.target.value })}
                  >
                    <option value="">Just {area}</option>
                    {[
                      ideas[area][1],
                      ...keys.filter((k) => k !== area && k !== ideas[area][1]),
                    ].map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </label>
                <small>One task in Tasks and Master Life Plan. No calendar change.</small>
                {(failed || save.isError) && (
                  <p role="alert">
                    {failed
                      ? "Can’t keep this draft on this device."
                      : "Save unconfirmed. Reconnect and check your steps before retrying."}
                  </p>
                )}
                {already && <p role="status">You already have this step.</p>}
                <div className="flex flex-wrap gap-3">
                  <button
                    className="dw-primary"
                    disabled={!draft.title.trim() || !!already}
                    onClick={() => save.mutate()}
                  >
                    Save step
                  </button>
                  <button
                    onClick={() => {
                      edit(false);
                      save.reset();
                      setDraft({ title: "", related: "", id: "" });
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </fieldset>
            ) : (
              <button className="text-left" onClick={start}>
                {draft.id && !already
                  ? "Resume draft"
                  : rows.length
                    ? "Add a step"
                    : "+ Choose a step"}
              </button>
            ))}
        </>
      )}
      {area ? (
        <JourneyLink href="/my-life?view=areas">See in Master Life Plan ›</JourneyLink>
      ) : (
        <JourneyLink href="/dimensions">Explore all 8 dimensions ›</JourneyLink>
      )}
    </section>
  );
}
