import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Copy, Link2, Loader2 } from "lucide-react";
import { SiApple, SiGooglecalendar } from "react-icons/si";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

export function CalendarConnectionsSheet({ open: subscribeOpen, onOpenChange: setSubscribeOpen, ownerId }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ownerId: string;
}) {
  const { toast } = useToast();
  const subscription = useQuery<{ url: string }>({
    queryKey: ["/api/calendar/ical-token", ownerId],
    queryFn: async () => (await apiRequest("GET", "/api/calendar/ical-token")).json(),
    enabled: subscribeOpen,
    retry: false,
  });
  const google = useQuery<{ available: boolean; connected: boolean; hasSourceSnapshot: boolean }>({
    queryKey: ["/api/life-os/calendar", ownerId],
    queryFn: async () => (await apiRequest("GET", "/api/life-os/calendar")).json(),
    enabled: subscribeOpen,
    retry: false,
  });
  const icalData = subscription.data;

  return (
      <Sheet open={subscribeOpen} onOpenChange={setSubscribeOpen}>
        <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-2xl pb-8">
          <SheetHeader className="mb-4">
            <SheetTitle className="flex items-center gap-2">
              <Link2 className="w-4 h-4" /> Calendar connections
            </SheetTitle>
            <SheetDescription>
              Choose how DWAI shares or reads calendar events.
            </SheetDescription>
          </SheetHeader>

            <div className="space-y-6">
              <section className="space-y-3" aria-label="Subscribe to DWAI events">
                <h3 className="text-sm font-semibold">Show DWAI events in Apple or Google Calendar</h3>
                <p className="text-sm text-muted-foreground">
                  A read-only subscription shows events from DWAI in your other calendar. That calendar controls when it refreshes.
                </p>
                {icalData?.url ? (
                  <div className="space-y-4">
                    {/* URL display */}
                    <div className="bg-muted rounded-xl px-3 py-2.5 flex items-center gap-2">
                      <p className="flex-1 text-xs text-muted-foreground font-mono truncate" data-testid="text-ical-url">
                        {icalData.url}
                      </p>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="shrink-0 h-7 px-2"
                        data-testid="button-copy-ical-url"
                        aria-label="Copy subscription link"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(icalData.url);
                            toast({ title: "Copied", description: "Paste this URL into Apple or Google Calendar." });
                          } catch {
                            toast({ title: "Could not copy the link", description: "Select and copy it directly.", variant: "destructive" });
                          }
                        }}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                    </div>

                    {/* Quick-action buttons */}
                    <div className="grid grid-cols-2 gap-3">
                      <a
                        href={`webcal://${icalData.url.replace(/^https?:\/\//, "")}`}
                        className="flex items-center gap-2 justify-center px-4 py-3 rounded-xl bg-card border border-border/60 hover:border-border transition-all"
                        data-testid="link-apple-calendar"
                      >
                        <SiApple className="w-4 h-4" />
                        <span className="text-sm font-medium">Apple Calendar</span>
                      </a>
                      <a
                        href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(icalData.url)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 justify-center px-4 py-3 rounded-xl bg-card border border-border/60 hover:border-border transition-all"
                        data-testid="link-google-calendar"
                      >
                        <SiGooglecalendar className="w-4 h-4 text-blue-500" />
                        <span className="text-sm font-medium">Google Calendar</span>
                      </a>
                    </div>

                    <p className="text-[11px] text-muted-foreground text-center px-2">
                      Anyone with this link can read the events and descriptions in the feed. Share it only with your calendar app.
                    </p>
                  </div>
                ) : subscription.isError ? (
                  <div className="space-y-2">
                    <p role="status" className="text-sm">Could not load your subscription link.</p>
                    <Button size="sm" variant="outline" onClick={() => void subscription.refetch()}>Retry subscription link</Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground" role="status">
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Loading subscription link…
                  </div>
                )}
              </section>
              <section className="space-y-3 border-t pt-4" aria-label="Read Google Calendar in DWAI">
                <h3 className="text-sm font-semibold">Read Google Calendar events in DWAI</h3>
                <p className="text-sm text-muted-foreground">DWAI can read selected Google calendars for your private agenda. Changes are made in the original calendar.</p>
                {google.isError ? (
                  <Button size="sm" variant="outline" onClick={() => void google.refetch()}>Retry Google connection status</Button>
                ) : google.isPending ? (
                  <p className="text-sm text-muted-foreground" role="status">Checking Google connection status…</p>
                ) : (
                  <p className="text-sm" role="status">
                    {google.data.connected && google.data.available ? "Google is connected. Review your selection and refresh status in calendar setup."
                      : !google.data.available ? "This server has not enabled Google calendar reads."
                      : !google.data.hasSourceSnapshot ? "Reading event details requires an approved private Life OS calendar snapshot."
                      : "Your calendar snapshot is ready to connect."}
                  </p>
                )}
                <Button asChild size="sm" variant="outline">
                  <Link href="/my-plan?view=learning" onClick={() => setSubscribeOpen(false)}>Open calendar setup</Link>
                </Button>
              </section>
            </div>
        </SheetContent>
      </Sheet>
  );
}
