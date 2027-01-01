import { useState } from "react";
import { useLocation } from "wouter";
import { useBillingAvailability } from "@/hooks/use-billing-availability";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Check, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { BillingPlan } from "@/lib/billing";
import { usePageMeta } from "@/hooks/use-page-meta";

/**
 * Map a checkout page plan key to the recurring plan the billing backend
 * actually sells. The server only offers monthly and annual subscriptions
 * (STRIPE_PRICE_ID_MONTHLY / STRIPE_PRICE_ID_ANNUAL); the one-time "lifetime"
 * plan has no real price, so it maps to null and is treated as unavailable
 * rather than silently charging a subscription.
 */
function planToBackend(planKey: string): "monthly" | "annual" | null {
  if (planKey === "plus-yearly") return "annual";
  if (planKey === "lifetime") return null;
  return "monthly";
}

/** Inline spinner label used on the confirm button during processing. */
function ProcessingLabel() {
  return (
    <>
      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      Processing…
    </>
  );
}

/** Metadata about each plan shown on the checkout page. */
const PLAN_DETAILS: Record<
  string,
  {
    label: string;
    billingPlan: BillingPlan;
    price: string;
    period: string;
    hasTrial?: boolean;
    trialNote?: string;
    features: string[];
  }
> = {
  "plus-yearly": {
    label: "DW Pro — Yearly",
    billingPlan: "plus",
    price: "$89.99",
    period: "/ year",
    hasTrial: true,
    trialNote: "7 days free, then $89.99/year. Cancel before trial ends to avoid charges.",
    features: [
      "Advanced personalized insights",
      "Adaptive scheduling tools",
      "Review your usage limits",
      "Conversation history and supported exports",
      "Ad-free experience",
      "Early access to new features",
    ],
  },
  "plus-monthly": {
    label: "DW Pro — Monthly",
    billingPlan: "plus",
    price: "$14.99",
    period: "/ month",
    hasTrial: false,
    trialNote: "No trial. Cancel anytime.",
    features: [
      "Advanced personalized insights",
      "Adaptive scheduling tools",
      "Review your usage limits",
      "Conversation history and supported exports",
      "Ad-free experience",
      "Early access to new features",
    ],
  },
  premium: {
    label: "DW Pro — Monthly",
    billingPlan: "premium",
    price: "$14.99",
    period: "/ month",
    hasTrial: false,
    trialNote: "No trial. Cancel anytime.",
    features: [
      "Advanced personalized insights",
      "Adaptive scheduling tools",
      "Review your usage limits",
      "Conversation history and supported exports",
      "Ad-free experience",
      "Early access to new features",
    ],
  },
  lifetime: {
    label: "DW Lifetime",
    billingPlan: "lifetime",
    price: "$99",
    period: "one-time",
    features: [
      "Everything in Pro",
      "Forever access",
      "All future features",
    ],
  },
};

/** Allowed back-navigation destinations from the checkout page. */
const ALLOWED_BACK_PATHS = new Set(["/paywall", "/subscription"]);

// Only an explicit supported plan can continue to hosted checkout.
export default function CheckoutPage() {
  usePageMeta("Checkout", "Complete your DW.ai premium subscription to unlock all features.");
  const [, setLocation] = useLocation();
  const [processing, setProcessing] = useState(false);
  const { toast } = useToast();

  const { status, notice, retry, billingConfigured } = useBillingAvailability();

  const searchParams = new URLSearchParams(
    typeof window !== "undefined" ? window.location.search : "",
  );
  const planKey = searchParams.get("plan") ?? "";
  const known = searchParams.getAll("plan").length === 1 &&
    Object.prototype.hasOwnProperty.call(PLAN_DETAILS, planKey);
  // Sanitize `from` to a known in-app path only.
  const rawFrom = searchParams.get("from") ?? "";
  const from = ALLOWED_BACK_PATHS.has(rawFrom) ? rawFrom : "/paywall";

  if (!known) return (
    <main className="mx-auto max-w-sm space-y-5 p-6 pt-16">
      <h1 className="text-2xl font-serif">Choose a plan first</h1>
      <p>We couldn’t identify a single plan in this link. Nothing has been ordered.</p>
      <Button data-testid="button-checkout-back" onClick={()=>setLocation(from)}>Back to plans</Button>
    </main>
  );
  const plan = PLAN_DETAILS[planKey];
  const isLifetime = plan.billingPlan === "lifetime";

  const backendPlan = planToBackend(planKey);

  const handleConfirm = async () => {
    // Honest guards: never fake a charge or grant entitlement locally.
    if (processing || !navigator.onLine || status?.tier !== "free" || !billingConfigured) {
      toast({
        title: "Payments aren't available yet",
        description: "Subscriptions aren't switched on for this app yet. Hang tight — you won't be charged.",
      });
      return;
    }
    if (!backendPlan) {
      toast({
        title: "This plan isn't available yet",
        description: "Lifetime access isn't offered right now. Please choose the monthly or yearly plan.",
        variant: "destructive",
      });
      return;
    }

    setProcessing(true);
    try {
      const res = await apiRequest("POST", "/api/billing/checkout", { plan: backendPlan });
      const body = (await res.json()) as { url?: string };
      if (body.url) {
        // Hand off to Stripe's hosted checkout. Stripe redirects back to
        // /upgrade?status=success on completion.
        window.location.assign(body.url);
        return;
      }
      throw new Error("No checkout URL returned");
    } catch (err) {
      toast({
        title: "Checkout failed",
        description: "Check your account and connection before trying again. (DW-PLAN-OPEN)",
        variant: "destructive",
      });
      setProcessing(false);
    }
  };

  const handleBack = () => {
    setLocation(from);
  };

  return (
    <div
      className="h-full overflow-y-auto bg-background flex flex-col items-center px-6 py-12"
      style={{ paddingTop: "max(env(safe-area-inset-top, 0px), 24px)" }}
      data-testid="checkout-page"
    >
      <div className="w-full max-w-sm space-y-8">
        {/* Back navigation */}
        <button
          onClick={handleBack}
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Go back"
          disabled={processing}
          data-testid="button-checkout-back"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        {/* ── Checkout form ───────────────────────────────────────────── */}
        <>
            <div role="status" className="text-sm text-center space-y-2">
              {isLifetime ? "Lifetime access is unavailable. No payment can be made."
                : status?.tier === "plus" ? "This account already has Pro." : notice}
              {retry && !isLifetime && <Button variant="outline" onClick={retry}>Retry</Button>}
            </div>
            {/* Header */}
            <div className="text-center space-y-1">
              <p className="text-xs uppercase tracking-widest text-muted-foreground font-medium">
                Order summary
              </p>
              <h1 className="text-2xl font-serif font-semibold text-foreground">
                {plan.label}
              </h1>
            </div>

            {/* Pricing */}
            <div className="rounded-xl border border-border p-5 space-y-4">
              <div className="flex items-end justify-between">
                <span className="text-3xl font-bold text-foreground">
                  {plan.price}
                </span>
                <span className="text-sm text-muted-foreground pb-1">
                  {plan.period}
                </span>
              </div>

              {plan.trialNote && (
                <p className="text-xs text-muted-foreground">{plan.trialNote}</p>
              )}

              {!isLifetime && <ul className="space-y-2 pt-1">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm">
                    <Check className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                    <span className="text-foreground">{f}</span>
                  </li>
                ))}
              </ul>}
            </div>

            <Button
              size="lg"
              className="w-full"
              onClick={handleConfirm}
              disabled={processing || !billingConfigured || !backendPlan || status?.tier !== "free"}
              data-testid="button-confirm-payment"
            >
              {processing ? <ProcessingLabel /> : !backendPlan || !billingConfigured || status?.tier !== "free"
                ? "Checkout unavailable" : "Review with Stripe"}
            </Button>
        </>
      </div>
    </div>
  );
}
