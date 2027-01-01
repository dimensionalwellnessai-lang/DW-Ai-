import { isBundledIOS } from "@/lib/bundled-ios";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { JourneyLink } from "@/lib/journey-navigation";
import { useDevice } from "./data";
import { Scan } from "./Scan";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

export function Attachment({
  open,
  close,
  append,
}: {
  open: boolean;
  close: () => void;
  append: (s: string) => void;
}) {
  const [issue, warn] = useState("");
  function add(s: string) {
    append(s);
    warn("");
    close();
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <DialogContent className="dw-scene overflow-auto max-h-[85dvh] max-w-sm">
        <DialogTitle>Add to your message</DialogTitle>
        <DialogDescription className="text-current">
          Review the result in your draft before sending.
        </DialogDescription>
        <div className="dw-body !p-0">
          <Scan purpose="chat" onRead={(v) => add("Photo description from DW · " + v)} />
          <label className="dw-chip cursor-pointer">
            Add a text file
            <input
              type="file"
              accept=".txt,.md,.csv"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  if (f.size > 8000) throw Error();
                  add(f.name + "\n" + (await f.text()));
                } catch {
                  warn("Choose a text file up to 8 KB.");
                }
              }}
            />
          </label>
          {issue && <small role="alert">{issue}</small>}
          <JourneyLink href="/life-system-import">Import a plan or document</JourneyLink>
        </div>
      </DialogContent>
    </Dialog>
  );
}

type Budget = { userId: string; monthlyLimit: number; spent: number; category: string };
const dollars = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
function BudgetView({ reference }: { reference: string }) {
  const [saved, remember, failed] = useDevice<{ amount: string; months: number } | null>(
    "savings." + reference,
    null
  );
  const { user } = useAuth();
  const data = useQuery<Budget[]>({
    queryKey: ["/api/finance/budgets", user?.id],
    enabled: !!user,
    retry: false,
    queryFn: async () => (await apiRequest("GET", "/api/finance/budgets")).json(),
  });
  const rows = data.data?.filter((b) => b.userId === user?.id) ?? [];
  const [amount, set] = useState(saved?.amount ?? "100"),
    [months, change] = useState(saved?.months ?? 12);
  return (
    <div className="dw-stack pt-3">
      {!user && isBundledIOS() ? (
        <small>Saved budgets aren’t available in device mode.</small>
      ) : !user ? (
        <JourneyLink href="/login">Sign in to see your saved budgets</JourneyLink>
      ) : data.isError ? (
        <p role="alert">Couldn’t check saved budgets.</p>
      ) : data.isPending ? (
        "Loading budgets…"
      ) : rows.length ? (
        rows.map((b) => (
          <div key={b.category}>
            <div className="dw-line">
              {b.category}
              <span>
                {dollars(b.spent)} of {dollars(b.monthlyLimit)}
              </span>
            </div>
            <progress
              value={Math.max(b.spent, 0)}
              max={Math.max(b.monthlyLimit, 1)}
              className="w-full"
            />
          </div>
        ))
      ) : (
        "No category budgets yet."
      )}
      <label>
        What if I set aside this much each month?
        <input
          type="number"
          className="dw-control mt-2"
          inputMode="decimal"
          min="0"
          max="1000000"
          value={amount}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <label>
        {months} months
        <input
          type="range"
          className="block w-full accent-emerald-200"
          min="1"
          max="120"
          value={months}
          onChange={(e) => change(+e.target.value)}
        />
      </label>
      <output className="text-xl font-display">
        {amount && +amount >= 0 && +amount <= 1e6
          ? dollars(+amount * months) + " in contributions"
          : "Enter an amount between $0 and $1,000,000"}
      </output>
      <small>
        Preview only. This assumes equal deposits and excludes interest. Your budgets stay
        unchanged.
      </small>
      <div className="dw-actions">
        <button
          disabled={!amount || +amount < 0 || +amount > 1e6}
          onClick={() => remember({ amount, months })}
        >
          Save scenario
        </button>
        {saved && <button onClick={() => remember(null)}>Forget scenario</button>}
      </div>
      {failed ? (
        <small role="alert">Device storage unavailable.</small>
      ) : (
        saved && (
          <small role="status">
            {dollars(+saved.amount)} monthly for {saved.months} months saved{" "}
            {user ? "on this device" : "for this guest session"}.
          </small>
        )
      )}
      <JourneyLink className="underline" href="/finances">
        Open finances
      </JourneyLink>
    </div>
  );
}

export function InlineAction({ question, reference }: { question: string; reference: string }) {
  const [review, setReview] = useState(false);
  if (/\b(youtube|find (?:a )?video|show me (?:a )?video)\b/i.test(question))
    return <VideoSearch initial={question} />;
  if (
    /\b(budget|savings?|down payment|buy a house|first home|mortgage|home plan)\b/i.test(question)
  )
    return (
      <details className="dw-panel" onToggle={(e) => setReview(e.currentTarget.open)}>
        <summary className="cursor-pointer">Review my budget</summary>
        {review && <BudgetView key={reference} reference={reference} />}
      </details>
    );
  const action: [RegExp, string, string][] = [
    [/\b(meals?|pantry|fridge|recipes?|cook)\b/i, "Plan a meal", "/wellness/food"],
    [/\b(workouts?|gym|exercise)\b/i, "Practice with DW", "/wellness/workouts"],
    [/\b(schedule|calendar|agenda)\b/i, "Review my day", "/calendar?view=day"],
    [/\b(groceries|grocery)\b/i, "Shop with DW", "/wellness/groceries"],
    [/\b(nutrition|ingredient)\b/i, "Explore my nutrition", "/wellness/nutrition"],
  ];
  const result = action.find(([r]) => r.test(question));
  return result ? (
    <JourneyLink className="dw-chip" href={result[2]}>
      {result[1]} ↗
    </JourneyLink>
  ) : null;
}
type VideoHit = { id: string; title: string; metadata?: { channel?: string } };
export function VideoSearch({ initial }: { initial: string }) {
  const [text, edit] = useState(initial.slice(0, 120));
  const search = useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: async (query: string) => {
      const response = await apiRequest("POST", "/api/explore/youtube", { query, maxResults: 4 });
      const data = await response.json();
      if (data.message || !Array.isArray(data.items)) throw Error("Unavailable");
      return (data.items as VideoHit[]).filter((v) => /^[a-zA-Z0-9_-]{11}$/.test(v.id));
    },
  });
  return (
    <details className="dw-panel">
      <summary className="cursor-pointer">Find videos on YouTube</summary>
      <div className="dw-stack pt-2">
        <label>
          Review your search
          <input
            className="dw-control"
            value={text}
            maxLength={120}
            onChange={(e) => edit(e.target.value)}
          />
        </label>
        <small>Only this search phrase goes to YouTube. Leave out personal information.</small>
        <button
          className="dw-chip"
          disabled={search.isPending || !text.trim()}
          onClick={() => search.mutate(text.trim())}
        >
          {search.isPending ? "Searching…" : "Search YouTube"}
        </button>
        {search.variables === text.trim() && (
          <>
            {search.isError && <p role="alert">Video search is unavailable. Try again later.</p>}
            {search.data?.length === 0 && <p>No videos found. Try another phrase.</p>}
            {search.data?.map((v) => (
              <a
                key={v.id}
                target="_blank"
                rel="noopener noreferrer"
                className="border-t pt-3"
                href={"https://www.youtube.com/watch?v=" + v.id}
              >
                {v.title}
                <small className="block">{v.metadata?.channel} · Open video ↗</small>
              </a>
            ))}
          </>
        )}
      </div>
    </details>
  );
}
