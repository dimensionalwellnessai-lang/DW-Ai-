import { supportCues } from "@shared/recovery";
import { isTransitionHelp, type TransitionView } from "../../shared/transitions";

export function formatTransitionHelp(view: TransitionView): string {
  const next = view.next || view.now;
  if (!next) return "There is no unresolved timed task or calendar event in your schedule. Check your existing plan or tell me what you want to do next. I won't invent a commitment.";
  const zone = view.preferences.timeZone || "UTC";
  const when = new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "short", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(next.start));
  const availability = next.conflicts ? " Your schedule also has an overlapping activity; check your calendar before choosing." : "";
  const guidance=view.support?supportCues[view.support.cue]+(view.support.feedback==="not_helpful"?" You said this cue was not helpful; choose another in System health.":""):"Let's preserve your current work: capture the next thought or step privately, prepare what you need, and begin with one manageable action.";
  return `Your ${view.next ? "next scheduled" : "current scheduled"} activity is “${next.title}” (${when}).${availability} ${guidance} If you need rest or to adjust the plan, use Today. I haven't marked anything done or changed your calendar. What are you transitioning away from?`;
}
export async function handleTransitionMessage(message: string,userId?: string) {
  if (!isTransitionHelp(message)) return null;
  if (!userId) return { response: "Sign in to see your own scheduled activities. You can still talk to me about preparing for a transition.", actionsTaken: [] };
  try {
    const { fetchTransitionView } = await import("./transition-store");
    return { response: formatTransitionHelp(await fetchTransitionView(userId)), actionsTaken: [] };
  } catch { return { response: "I can't confirm your schedule right now. Open Today to retry; I won't guess what is next.", actionsTaken: [] }; }
}
