import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { APP_VERSION } from "@/routes/registry";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/queryClient";

export function WhatsNewModal() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  function changeOpen(next: boolean) {
    setOpen(next);
    if (open && !next && user) void apiRequest("POST", "/api/whats-new/state", { version: APP_VERSION }).catch(() => {});
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" className="min-h-11 justify-start px-0">What&apos;s new in DWAI</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge variant="secondary">What&apos;s new</Badge>
            <span className="text-xs text-muted-foreground">v{APP_VERSION}</span>
          </div>
          <DialogTitle>A few gentle upgrades are ready</DialogTitle>
          <DialogDescription>
            You&apos;ll now find a more unified discovery flow, a new space for reframing difficult moments, and clearer tracking for reminders and tours.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-sm text-foreground">
          <div className="rounded-lg border bg-card p-3">
            <p className="font-medium">Unified Feed</p>
            <p className="text-muted-foreground">Search, filter, and shape your feed with like, favorite, save, and hide actions.</p>
          </div>
          <div className="rounded-lg border bg-card p-3">
            <p className="font-medium">Energy Transmutation</p>
            <p className="text-muted-foreground">Bring a charged situation in and get a calmer reframe plus a grounded exercise.</p>
          </div>
          <div className="rounded-lg border bg-card p-3">
            <p className="font-medium">Steadier state tracking</p>
            <p className="text-muted-foreground">Reminders, tours, and product updates now remember where you left off more clearly.</p>
          </div>
        </div>

        <DialogFooter>
          <Button className="min-h-11 w-full" onClick={() => changeOpen(false)}>Got it</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
