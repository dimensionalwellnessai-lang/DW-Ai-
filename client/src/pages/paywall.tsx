import { useState } from "react";
import { useLocation } from "wouter";
import { useBillingAvailability } from "@/hooks/use-billing-availability";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { simulateRestore } from "@/lib/billing";
import { apiRequest } from "@/lib/queryClient";
import { usePageMeta } from "@/hooks/use-page-meta";

// A pending or failed status check keeps checkout closed.
export default function PaywallPage() {
  usePageMeta("Upgrade", "Unlock premium features to accelerate your wellness journey.");
  const [, setLocation] = useLocation();
  const [showOtherPlans, setShowOtherPlans] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [checkingOut, setCheckingOut] = useState<"monthly" | "annual" | null>(null);
  const [openingPortal, setOpeningPortal] = useState(false);
  const { toast } = useToast();

  const { status, notice, retry, billingConfigured } = useBillingAvailability();
  const isPlus = status?.tier === "plus";

  const startCheckout = async (plan: "monthly" | "annual") => {
    if (checkingOut || !navigator.onLine || !billingConfigured || status?.tier !== "free") {
      toast({
        title: "Billing not available",
        description: "Subscriptions aren't configured on this server yet. Please contact support.",
        variant: "destructive",
      });
      return;
    }
    setCheckingOut(plan);
    try {
      const res = await apiRequest("POST", "/api/billing/checkout", { plan });
      const body = (await res.json()) as { url?: string };
      if (body.url) {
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
      setCheckingOut(null);
    }
  };

  const handleStartTrial = () => startCheckout("annual");
  const handleMonthly = () => startCheckout("monthly");

  const handleManageSubscription = async () => {
    if (!navigator.onLine || !billingConfigured || !isPlus) return;
    setOpeningPortal(true);
    try {
      const res = await apiRequest("POST", "/api/billing/portal");
      const body = (await res.json()) as { url?: string };
      if (body.url) {
        window.location.assign(body.url);
        return;
      }
      throw new Error("No portal URL returned");
    } catch (err) {
      toast({
        title: "Couldn't open billing portal",
        description: "Check your account and connection before trying again. (DW-PLAN-OPEN)",
        variant: "destructive",
      });
      setOpeningPortal(false);
    }
  };

  const handleContinueFree = () => {
    setLocation("/");
  };

  const handleRestore = async () => {
    setRestoring(true);
    try {
      const result = await simulateRestore();
      if (result.success) {
        toast({
          title: "Purchase restored",
          description: "DW Pro has been restored to your account.",
        });
        setLocation("/");
      } else {
        toast({
          title: "Nothing to restore",
          description: result.message,
          variant: "destructive",
        });
      }
    } catch {
      toast({
        title: "Restore failed",
        description: "Could not restore purchase. Please try again.",
        variant: "destructive",
      });
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div
      className="h-full overflow-y-auto bg-background flex flex-col items-center px-6 py-12"
      style={{ paddingTop: "max(env(safe-area-inset-top, 0px), 24px)" }}
      data-testid="paywall-page"
    >
      <div className="w-full max-w-sm space-y-8">
        {/* Header */}
        <div className="text-center space-y-2">
          <p className="text-xs uppercase tracking-widest text-muted-foreground font-medium">
            DW Pro
          </p>
          <h1 className="text-2xl font-serif font-semibold text-foreground">
            Keep your momentum<br />with Pro.
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Free gives you personalized recommendations, insights, and scheduling.
            Review Pro options and availability below.
          </p>
        </div>

        {notice && <div role="status" className="space-y-2 text-center">
          <p data-testid="text-billing-unavailable">{notice}</p>
          {retry && <Button variant="outline" onClick={retry}>Retry</Button>}
        </div>}

        {/* Pro members see a manage-subscription panel instead of pricing */}
        {isPlus ? (
          <div className="space-y-3" data-testid="panel-already-plus">
            <div className="rounded-xl border border-border p-4 text-center space-y-1">
              <p className="text-sm font-medium text-foreground">You're on DW Pro</p>
              {status?.periodEnd && (
                <p className="text-xs text-muted-foreground">
                  Current period ends {new Date(status.periodEnd).toLocaleDateString()}
                </p>
              )}
            </div>
            <Button
              size="lg"
              className="w-full"
              onClick={handleManageSubscription}
              disabled={openingPortal || !billingConfigured}
              data-testid="button-manage-subscription"
            >
              {openingPortal ? (
                <span className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Opening…</span>
              ) : (
                "Manage subscription"
              )}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <Button
              size="lg"
              className="w-full"
              onClick={handleStartTrial}
              disabled={restoring || checkingOut !== null || !billingConfigured}
              data-testid="button-start-trial"
            >
              {checkingOut === "annual" ? (
                <span className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Redirecting…</span>
              ) : (
                billingConfigured ? "Review yearly trial" : "Checkout unavailable"
              )}
            </Button>
            <div className="text-center space-y-0.5">
              <p className="text-xs text-muted-foreground">
                Pro Yearly — $89.99/yr <span className="text-primary font-medium">(Best Value)</span>
              </p>
              <p className="text-xs text-muted-foreground">
                7 days free, then $89.99/year&nbsp;•&nbsp;Cancel before trial ends to avoid charges
              </p>
              <p className="text-xs text-muted-foreground">
                When available, checkout opens with Stripe
              </p>
            </div>
          </div>
        )}

        {/* Other plans toggle */}
        <div className="space-y-2">
          <button
            onClick={() => setShowOtherPlans((v) => !v)}
            className="w-full flex items-center justify-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
            data-testid="button-other-plans-toggle"
            aria-expanded={showOtherPlans}
            disabled={restoring}
          >
            Other plans
            {showOtherPlans ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
          </button>

          {showOtherPlans && (
            <div className="rounded-xl border border-border p-4 space-y-3" data-testid="panel-other-plans">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-foreground">Monthly</p>
                </div>
                <p className="text-xs text-muted-foreground">
                  $14.99/month&nbsp;•&nbsp;No trial&nbsp;•&nbsp;Cancel anytime
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={handleMonthly}
                disabled={restoring || checkingOut !== null || !billingConfigured || isPlus}
                data-testid="button-monthly"
              >
                {checkingOut === "monthly" ? (
                  <span className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Redirecting…</span>
                ) : (
                  "Subscribe monthly"
                )}
              </Button>
            </div>
          )}
        </div>

        {/* Continue with Free */}
        <Button
          variant="ghost"
          size="sm"
          className="w-full text-muted-foreground"
          onClick={handleContinueFree}
          disabled={restoring}
          data-testid="button-continue-free"
        >
          {isPlus ? "Return home" : "Continue with free"}
        </Button>

        {/* Footer links */}
        <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
          <button
            onClick={handleRestore}
            className="hover:text-foreground transition-colors disabled:opacity-50"
            disabled={restoring || !status}
            data-testid="button-restore"
          >
            {restoring ? (
              <span className="flex items-center gap-1">
                <Loader2 className="h-3 w-3 animate-spin" />Restoring…
              </span>
            ) : (
              "Restore purchase"
            )}
          </button>
          <span aria-hidden="true">·</span>
          <a
            href="/privacy-terms"
            className="hover:text-foreground transition-colors"
            data-testid="link-terms"
          >
            Terms &amp; Privacy
          </a>
        </div>
      </div>
    </div>
  );
}
