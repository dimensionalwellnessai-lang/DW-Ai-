import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { journeyChatUrl, type JourneyView } from "@shared/transformation";

// Not a new destination: all entry points open the existing DW conversation.
export function TransformationEntry({ source }: { source: "today" | "blueprint" | "current" | "plan" }) {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { data, isSuccess, isError, refetch } = useQuery<JourneyView | null>({
    queryKey: ["/api/transformation", user?.id],
    enabled: !!user?.id,
    queryFn: async () => (await apiRequest("GET", "/api/transformation")).json(),
    staleTime: 30_000,
    retry: false,
  });
  if (!user) return null;
  if (isError) return (
    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground" role="status">
      Journey progress is unavailable.
      <Button size="sm" variant="ghost" onClick={() => void refetch()}>Retry</Button>
    </div>
  );
  if (!isSuccess) return null;
  const message = !data ? "Start my 90-day transformation" : data.status === "paused" ? "Resume my journey" :
    data.status === "completed" ? "Help me maintain what I learned during my 90-day transformation." : "What's my lesson today?";
  return (
    <Card data-testid={`transformation-entry-${source}`}>
      <CardContent className="space-y-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold text-sm">Becoming Me • 90-day transformation</h2>
          {data && <span className="text-xs text-muted-foreground">{data.completedDays}/90</span>}
        </div>
        {data?.personalized&&<p className="text-xs text-muted-foreground">Your approved curriculum · dates are not completion</p>}
        {data && <progress aria-label="Journey days completed" value={data.completedDays} max={90} className="w-full h-2 accent-primary" />}
        <p className="text-sm text-muted-foreground">
          {!data ? "Learn, apply and reflect with DW at your own pace." :
            data.status === "paused" ? "Paused — your progress is saved." :
            data.status === "completed" ? "Journey complete. Keep what works and continue learning." :
            `Day ${data.lesson?.day}: ${data.lesson?.title}${data.personalized?.currentOutcome?" — "+data.personalized.currentOutcome:""}`}
        </p>
        <Button size="sm" variant="outline" className="w-full" onClick={() => navigate(journeyChatUrl(message, source))}>
          {!data ? "Start with DW" : data.status === "paused" ? "Resume with DW" : data.status === "completed" ? "Maintain with DW" : "Learn with DW"}
        </Button>
        {source === "today" && (
          <Button size="sm" variant="ghost" className="w-full" onClick={() => navigate("/feed")}>
            Explore The Current
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
