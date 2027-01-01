import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { JourneyLink as Link } from "@/lib/journey-navigation";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { ProactiveCheckins } from "@/features/home/components/ProactiveCheckins";
import { report, type JourneyView } from "@shared/journey";
const path = "/api/operating-cycle/journey";
export function JourneyPanel({ compact = false }: { compact?: boolean }) {
  const { user } = useAuth();
  return user ? <Panel key={user.id} userId={user.id} compact={compact} /> : null;
}
function Panel({ userId, compact }: { userId: string; compact: boolean }) {
  const [text, setText] = useState("");
  const [hour, setHour] = useState(10);
  const [result, setResult] = useState({ id: "", text: "" });

  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const q = useQuery<JourneyView>({
    queryKey: [path, userId],
    queryFn: async () => (await apiRequest("GET", path)).json(),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 60000,
  });
  const v = q.data,
    p = v?.plan;
  const outcome = result.id === p?.taskId ? result.text : "";
  const steps = text
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => {
      const [title, ...instructions] = line.split("|");
      return {
        title: title.trim(),
        instructions: instructions.join("|").trim() || "Choose the smallest useful first action.",
      };
    });
  const m = useMutation({
    mutationFn: async (action: string) => {
      if (action === "connect") {
        const result = await (await apiRequest("POST", path + "/google", {})).json();
        window.location.assign(result.url);
        return;
      }
      await apiRequest(
        "POST",
        path,
        action === "start"
          ? { action, timezone, hour, steps }
          : {
              action,
              revision: p?.revision,
              ...(action === "complete"
                ? { outcome }
                : action === "append"
                  ? { steps }
                  : action === "book"
                    ? { slot: p?.slot }
                    : action === "release_booking" ? v?.releasableBooking ?? {} : {}),
            }
      );
      setResult({ id: "", text: "" });
      setText("");
    },
    onSettled: async () => {
      await Promise.all(
        [path, "/api/operating-cycle", "/api/tasks", "/api/calendar"].map((url) =>
          queryClient.invalidateQueries({ queryKey: [url] })
        )
      );
    },
  });
  if (q.isError) return <button onClick={() => void q.refetch()}>Plan unavailable • Retry</button>;
  if (!v) return null;
  if (compact)
    return (
      <Link href="/my-plan" className="block rounded-xl border p-3 text-sm break-words">
        <strong>
          {!p
            ? "Create a custom practice plan"
            : p.paused
              ? "Plan paused"
              : v.away
                ? "Welcome back • Resume one step"
                : v.day > 90
                  ? "Maintenance review"
                  : "Custom plan • " + p.position + "/" + p.steps.length + " steps"}
        </strong>
        <p>
          {p?.steps[p.position]?.title ??
            (p ? "Review your progress" : "Choose from your goals or paste your own steps")}
        </p>
        {p?.slot && <p>Suggested • {new Date(p.slot).toLocaleString()}</p>}
        {p?.problem && <p>{p.problem}</p>}
      </Link>
    );
  const action = (key: string, label: string, disabled = false) => (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={disabled || m.isPending}
      onClick={() => m.mutate(key)}
    >
      {label}
    </Button>
  );
  return (
    <section className="my-4 rounded-2xl border bg-card p-4 space-y-3 text-sm break-words">
      <h2 className="font-semibold text-lg">Your custom practice plan</h2>
      {!p ? (
        <>
          <p>
            Choose a first step or paste up to 90, one per line. Once you approve the plan, DW creates one task at a time. Record what you did to move forward.
          </p>
          <button
            className="underline"
            onClick={() =>
              setText(
                "Notice a pattern | What got in the way of your goal yesterday?\nPractice a transition | Save your place before switching activities.\nReview and adapt | Choose one change that helped and repeat it."
              )
            }
          >
            Use a three-step starter
          </button>
          {v.suggestions.map((s, i) => (
            <button
              key={i}
              className="block underline text-left"
              onClick={() =>
                setText((t) => [t, s.title + " | " + s.instructions].filter(Boolean).join("\n"))
              }
            >
              Add {s.title}
            </button>
          ))}
          <textarea
            className="w-full rounded border p-2 bg-background"
            rows={5}
            aria-label="Ordered steps"
            placeholder={
              "Explore graphic design | Compare two course outlines\nPractice layout | Sketch a poster"
            }
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <label className="block">
            Preferred start hour ({timezone}){" "}
            <input
              className="bg-background border rounded p-1"
              type="number"
              min={0}
              max={22}
              value={hour}
              onChange={(e) => setHour(Number(e.target.value))}
            />
          </label>
          <p>
            With background check-ins, DW looks for 15 minutes over the next four hours from that
            start time, ending by 11 PM. Suggestions don’t reserve time. Your chosen time zone applies to DWAI check-ins and transition reminders; booked times stay fixed.
          </p>
          <ol className="list-decimal pl-5">
            {steps.map((s, i) => (
              <li key={i}>{s.title}</li>
            ))}
          </ol>
          {action(
            "start",
            "Approve " + steps.length + " ordered steps",
            !steps.length ||
              steps.length > 90 ||
              steps.some((s) => !s.title || s.title.length > 180 || s.instructions.length > 1200) ||
              new Set(steps.map((s) => s.title.toLowerCase())).size !== steps.length
          )}
          {steps.length > 0 && (
            <p className="text-xs">
              Use distinct titles up to 180 characters and instructions up to 1,200 characters.
            </p>
          )}
        </>
      ) : (
        <>
          <p className="whitespace-pre-line">{report(v)}</p>
          {p.slot && !p.paused && action("book", "Book 15 minutes in DWAI Calendar")}
          {v.releasableBooking && action("release_booking", "Release elapsed booking and find a new time")}
          {v.releasableBooking && <p className="text-xs">Keeps the old calendar entry as history. This does not record completion or reserve a new time.</p>}
          {p.steps.length < 90 && (
            <details>
              <summary>Add steps to this plan</summary>
              <textarea
                className="w-full rounded border p-2 bg-background"
                aria-label="More steps"
                placeholder="One title | instructions per line"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              {action(
                "append",
                "Approve additional steps",
                !steps.length || steps.length + p.steps.length > 90
              )}
            </details>
          )}
          {p.taskId && !p.paused && (
            <div key={p.taskId} className="space-y-2">
              <Link href={"/tasks?selected="+encodeURIComponent(p.taskId)} className="block underline">View current task</Link>
              <Link href="/talk?src=journey&prefill=%2Fplan" className="block underline">
                Open this step in Talk to DW
              </Link>
              <input
                value={outcome}
                maxLength={500}
                onChange={(e) => setResult({ id: p.taskId!, text: e.target.value })}
                className="w-full bg-background rounded border p-2"
                placeholder="What did you complete?"
                aria-label="Outcome"
              />
              {action("complete", "Record completion", !outcome.trim())}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {action(p.paused ? "resume" : "pause", p.paused ? "Resume" : "Pause plan")}
            {v.away && action("visit", "I’m back")}
          </div>
          <details>
            <summary>Steps and recent activity</summary>
            {p.steps.map((s, i) => (
              <p key={i}>
                {i < p.position ? "Recorded" : i === p.position ? "Current" : "Upcoming"} •{" "}
                {s.title}
              </p>
            ))}
            {p.log.map((l, i) => (
              <p key={i}>
                {new Date(l.time).toLocaleString()} — {l.message}
              </p>
            ))}
          </details>
          <p>
            {p.reviewed
              ? "Last review " + new Date(p.reviewed).toLocaleString()
              : "Awaiting a background review"}
          </p>
          <p>
            Availability uses DWAI commitments
            {v.connected
              ? " and selected Google Calendar busy times (primary by default). Last successful sync: " +
                (p.synced ? new Date(p.synced).toLocaleString() : "pending")
              : " only."}
          </p>
          {v.connected ? (
            action("disconnect", "Disconnect calendar")
          ) : v.available ? (
            action("connect", "Connect Google busy times (read only)")
          ) : (
            <p>Google Calendar connection unavailable.</p>
          )}
        </>
      )}
      {m.isError && (
        <p role="alert">Could not apply that change. Check the current plan before retrying.</p>
      )}
      <ProactiveCheckins userId={userId} timezone={timezone} />
    </section>
  );
}
