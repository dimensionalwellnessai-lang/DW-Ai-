import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { LearningGuideSteps } from "@/components/learning-guide-steps";

const steps = [
  "Set aside what you were doing for a moment, if it feels comfortable.",
  "Notice one thing around you that you can see, hear, or feel.",
  "When you’re ready, choose what you want to do next. You can leave it undecided.",
];

function today() {
  const date = new Date();
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
}

export function SupportResetOffer({ ownerId, allowed }: { ownerId?: string; allowed: boolean }) {
  const key = "dw:learning:reset-dismissed:" + (ownerId ? "owner:" + ownerId : "guest");
  const [open, setOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(key) === today(); }
    catch { return true; }
  });
  useEffect(() => {
    if (open) heading.current?.focus();
  }, [open]);
  function dismiss() {
    setDismissed(true);
    try { localStorage.setItem(key, today()); } catch { /* Remain dismissed while this view is open. */ }
  }
  function focusSupportChoice(from: Element) {
    from.closest('[role="dialog"]')?.querySelector<HTMLButtonElement>('ul[aria-label="Support choices"] button')?.focus();
  }

  if (!allowed) return null;
  if (open) return (
    <section className="space-y-3 rounded-xl border border-border p-3" aria-labelledby="brief-reset-heading">
      <h3 id="brief-reset-heading" ref={heading} tabIndex={-1} className="font-medium">Take a moment</h3>
      <LearningGuideSteps steps={steps} detail="You can stop whenever you like, stay seated, or step away from the screen." />
      <Button type="button" variant="ghost" className="min-h-11" onClick={event => {
        setOpen(false);
        focusSupportChoice(event.currentTarget);
      }}>Done with this reset</Button>
    </section>
  );
  if (dismissed) return null;
  return (
    <section className="space-y-1 rounded-xl border border-border p-3" aria-label="Optional companion reset">
      <p className="text-sm">Would you like a brief reset?</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="min-h-11" onClick={() => { dismiss(); setOpen(true); }}>Open a brief reset</Button>
        <Button type="button" variant="ghost" className="min-h-11" onClick={event => {
          dismiss();
          focusSupportChoice(event.currentTarget);
        }}>Not now</Button>
      </div>
    </section>
  );
}
