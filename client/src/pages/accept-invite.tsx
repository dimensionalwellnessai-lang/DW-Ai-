/**
 * Accept Accountability Partner Invite
 * Handles the /accountability/accept-invite/:token deep-link.
 */

import { useEffect, useState } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, Users, CheckCircle2, XCircle, Link2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { usePageMeta } from "@/hooks/use-page-meta";

interface InviteInfo {
  invitedEmail: string;
  requesterEmail: string;
  requesterName: string | null;
  invitedAt: string | null;
}

export default function AcceptInvitePage() {
  usePageMeta("Accept Invite", "Accept your DW.ai invitation to get started.");
  const [, params] = useRoute("/accountability/accept-invite/:token");
  const token = params?.token ?? "";
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const {
    user,
    isAuthenticated,
    isLoading: authLoading,
    isFetching,
    sessionUnavailable,
    refetch: retryAuth,
  } = useAuth();
  const client = useQueryClient();
  const [result, setResult] = useState<{
    owner: string;
    token: string;
    status: "accepted" | "declined";
  } | null>(null);
  const outcome = result?.token === token && result.owner === user?.id ? result.status : null;
  const tokenPath = encodeURIComponent(token);

  // If the user is not logged in, redirect to login with a return URL
  useEffect(() => {
    if (!sessionUnavailable && !authLoading && !isFetching && !isAuthenticated && tokenPath) {
      const search = new URLSearchParams({
        returnTo: `/accountability/accept-invite/${tokenPath}`,
      });
      navigate(`/login?${search}`, { replace: true });
    }
  }, [sessionUnavailable, authLoading, isFetching, isAuthenticated, navigate, tokenPath]);

  async function request(action: "invite" | "accept" | "decline") {
    if (!user?.id || !navigator.onLine) throw Error("DW-INVITE-OFFLINE");
    const response = await fetch("/api/accountability/partner/" + action + "/" + tokenPath, {
      method: action === "invite" ? "GET" : "POST",
      credentials: "include",
      cache: "no-store",
      headers: { "X-DWAI-Owner": user.id },
    });
    if (!response.ok) throw Error("DW-INVITE-" + response.status);
    const receipt = await response.json();
    if (action !== "invite" && receipt.success !== true) throw Error("DW-INVITE-RECEIPT");
    return receipt;
  }

  // Look up the invite details
  const {
    data: invite,
    isLoading,
    isError,
    isPaused,
    refetch,
  } = useQuery<InviteInfo>({
    queryKey: ["partner-invitation", user?.id, tokenPath],
    gcTime: 0,
    queryFn: () => request("invite"),
    enabled: !!tokenPath && isAuthenticated,
    retry: 1,
  });

  const acceptMutation = useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: async () => {
      const owner = user!.id;
      await request("accept");
      return { owner, token };
    },
    onSuccess: ({ owner, token }) => {
      setResult({ owner, token, status: "accepted" });
      void client.invalidateQueries({ queryKey: ["/api/accountability/partner"] });
      toast({ title: "Partner linked!", description: "You're now accountability partners." });
    },
    onError: () => {
      toast({
        title: "Could not accept invite",
        description: "Reconnect and reopen the invitation to check its status. (DW-INVITE-REVIEW)",
        variant: "destructive",
      });
    },
  });

  const declineMutation = useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: async () => {
      const owner = user!.id;
      await request("decline");
      return { owner, token };
    },
    onSuccess: ({ owner, token }) => {
      setResult({ owner, token, status: "declined" });
      void client.invalidateQueries({ queryKey: ["/api/accountability/partner"] });
      toast({ title: "Invite declined" });
    },
    onError: () => {
      toast({
        title: "Could not decline invite",
        description: "Reopen this invitation to check its status. (DW-INVITE-REVIEW)",
        variant: "destructive",
      });
    },
  });

  // ── Loading ────────────────────────────────────────────────────────────────
  if (sessionUnavailable || isPaused)
    return (
      <div role="alert" className="p-6">
        Couldn’t verify this invitation. Reconnect and check your account.{" "}
        <Button onClick={() => (sessionUnavailable ? void retryAuth() : void refetch())}>
          Retry
        </Button>
      </div>
    );
  if (authLoading || !isAuthenticated || isLoading) {
    return (
      <div className="min-h-full flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // ── Outcome screens ────────────────────────────────────────────────────────
  if (outcome === "accepted") {
    return (
      <div className="min-h-full flex items-center justify-center p-4">
        <Card className="w-full break-words max-w-md text-center">
          <CardContent className="pt-8 pb-8 space-y-4">
            <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto" />
            <h2 className="text-2xl font-bold">You're linked!</h2>
            <p className="text-muted-foreground">
              You and your partner are now accountability partners. Review your accountability
              settings together.
            </p>
            <Button onClick={() => navigate("/accountability")} className="w-full">
              <Link2 className="w-4 h-4 mr-2" />
              View Accountability Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (outcome === "declined") {
    return (
      <div className="min-h-full flex items-center justify-center p-4">
        <Card className="w-full break-words max-w-md text-center">
          <CardContent className="pt-8 pb-8 space-y-4">
            <XCircle className="w-16 h-16 text-muted-foreground mx-auto" />
            <h2 className="text-2xl font-bold">Invite declined</h2>
            <p className="text-muted-foreground">
              The invite has been declined. You can always accept another invite later.
            </p>
            <Button variant="outline" onClick={() => navigate("/")} className="w-full">
              Go to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ── Error ──────────────────────────────────────────────────────────────────
  if (isError || !invite) {
    return (
      <div className="min-h-full flex items-center justify-center p-4">
        <Card className="w-full break-words max-w-md text-center">
          <CardContent className="pt-8 pb-8 space-y-4">
            <XCircle className="w-16 h-16 text-destructive mx-auto" />
            <h2 className="text-2xl font-bold">Couldn’t open this invitation</h2>
            <p className="text-muted-foreground">
              This link may already have been used. Sign in with the email address that received the
              invitation.
            </p>
            <Button onClick={() => void refetch()}>Retry invitation</Button>
            <Button variant="outline" onClick={() => navigate("/")} className="w-full">
              Go to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ── Invite confirmation ────────────────────────────────────────────────────

  return (
    <div className="min-h-full flex items-center justify-center p-4">
      <Card className="w-full break-words max-w-md">
        <CardHeader className="text-center">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
            <Users className="w-8 h-8 text-primary" />
          </div>
          <CardTitle className="font-serif">Partner invitation</CardTitle>
          <CardDescription>
            {invite.requesterName || "Someone"} invited you to be accountability partners on DWAI.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-4 rounded-lg bg-muted/50 text-sm space-y-1">
            <p>
              <span className="text-muted-foreground">From:</span>{" "}
              <span className="font-medium">{invite.requesterEmail}</span>
            </p>
            <p>
              <span className="text-muted-foreground">Sent to:</span>{" "}
              <span className="font-medium">{invite.invitedEmail}</span>
            </p>
            {invite.invitedAt && (
              <p>
                <span className="text-muted-foreground">Sent:</span>{" "}
                <span>{new Date(invite.invitedAt).toLocaleDateString()}</span>
              </p>
            )}
          </div>

          <p className="text-sm text-muted-foreground text-center">
            Accepting links your accounts and shows your profile name and email to your partner. You
            can unlink in Accountability.
          </p>

          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => declineMutation.mutate()}
              disabled={declineMutation.isPending || acceptMutation.isPending}
            >
              {declineMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Decline"}
            </Button>
            <Button
              className="flex-1"
              onClick={() => acceptMutation.mutate()}
              disabled={acceptMutation.isPending || declineMutation.isPending}
            >
              {acceptMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4 mr-2" />
              )}
              Accept
            </Button>
          </div>
          <Button
            variant="ghost"
            className="w-full"
            onClick={() => navigate("/", { replace: true })}
            disabled={acceptMutation.isPending || declineMutation.isPending}
          >
            Decide later
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
