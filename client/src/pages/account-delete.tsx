import { useState } from "react";
import { useLocation } from "wouter";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/page-header";
import { AlertTriangle, Trash2, Download } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { collectAccountExport } from "@/lib/account-export";
import { usePageMeta } from "@/hooks/use-page-meta";
import { useAuth } from "@/hooks/use-auth";
import { clearDeletedAccountDeviceState } from "@/lib/account-device-state";

export default function AccountDeletePage() {
  usePageMeta("Delete Account", "Permanently delete your DW.ai account and data.");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user, isLoading, sessionUnavailable, refetch } = useAuth();
  const [exporting, setExporting] = useState(false);
  const [problem, setProblem] = useState("");
  const [confirmedOwner, confirm] = useState<string>();
  const confirmed = !!user?.id && confirmedOwner === user.id;
  const setConfirmed = (value: boolean) => confirm(value ? user?.id : undefined);
  const [showFinalDialog, setShowFinalDialog] = useState(false);

  const deleteAccountMutation = useMutation({
    // Destructive requests must not sit in a queue for the next login.
    networkMode: "always",
    retry: false,
    mutationFn: async (_ownerId: string) => {
      if (!navigator.onLine) throw Error("offline");
      const response = await fetch("/api/auth/delete-account", {
        method: "DELETE",
        headers: { "X-DWAI-Owner": _ownerId },
        credentials: "include",
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to delete account");
      }

      const result = await response.json();
      if (result.success !== true) throw Error("No deletion receipt");
      return result;
    },
    onSuccess: (_response, ownerId) => {
      queryClient.clear();
      try {
        clearDeletedAccountDeviceState(ownerId);
      } catch {
        /* Browser storage can be unavailable. */
      }
      toast({
        title: "Account deleted",
        description: "Your account has been deleted.",
      });
      setLocation("/login");
    },
    onError: () => {
      confirm(undefined);
      setProblem(
        "DW couldn’t confirm deletion. Reconnect and check your account before trying again. (DW-ACCOUNT-DELETE)"
      );
      toast({
        title: "Couldn’t confirm deletion",
        description: "Check your connection and sign-in.",
        variant: "destructive",
      });
    },
  });

  if (isLoading)
    return (
      <p role="status" className="p-6">
        Checking your account…
      </p>
    );
  if (sessionUnavailable || !user?.id)
    return (
      <section className="mx-auto max-w-md p-6 space-y-4" aria-labelledby="account-gate">
        <h1 id="account-gate" className="text-2xl font-semibold">
          Export or delete account
        </h1>
        <p role="status">
          {sessionUnavailable
            ? "Reconnect to verify your account before making changes."
            : "Sign in to review your account. Your guest entries stay on this device."}
        </p>
        <Button
          onClick={() =>
            sessionUnavailable ? void refetch() : setLocation("/login?returnTo=%2Faccount%2Fdelete")
          }
        >
          {sessionUnavailable ? "Try again" : "Sign in"}
        </Button>
        <Button variant="ghost" onClick={() => setLocation("/")}>
          Go to Home
        </Button>
      </section>
    );

  const handleExportData = async () => {
    if (exporting || deleteAccountMutation.isPending) return;
    setExporting(true);
    setProblem("");
    try {
      if (!user?.id) throw Error("Sign in first");
      const data = await collectAccountExport(fetch, user.id);
      if (!data.exportStatus.availableSections.length) {
        throw new Error("No export sections are available");
      }

      // Create downloadable JSON file
      const dataStr = JSON.stringify(data, null, 2);
      const dataBlob = new Blob([dataStr], { type: "application/json" });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `dwai-data-export-${new Date().toISOString().split("T")[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      toast({
        title: data.exportStatus.complete ? "Download requested" : "Partial download requested",
        description: data.exportStatus.complete
          ? "All requested sections are included in your JSON file."
          : `Your file includes the available sections. ${data.exportStatus.unavailableSections.length} could not be retrieved. Check exportStatus and retry before deleting your account.`,
        ...(data.exportStatus.complete ? {} : { variant: "destructive" as const }),
      });
    } catch (error) {
      setProblem(
        "Couldn’t prepare your file. Verify your account and connection before retrying. (DW-ACCOUNT-EXPORT)"
      );
      toast({
        title: "Export failed",
        description: "Could not export your data. Please try again.",
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteClick = () => {
    if (!confirmed) {
      toast({
        title: "Confirmation required",
        description: "Please check the confirmation box to proceed.",
        variant: "destructive",
      });
      return;
    }
    setShowFinalDialog(true);
  };

  const handleFinalConfirm = () => {
    setShowFinalDialog(false);
    if (confirmed && confirmedOwner) deleteAccountMutation.mutate(confirmedOwner);
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <PageHeader title="Delete Account" backPath="/settings" />

      <div className="flex-1 min-h-0 overflow-auto">
        <section className="p-4 max-w-2xl mx-auto space-y-4">
          {problem && <p role="alert">{problem}</p>}
          <div className="space-y-2">
            <p className="flex gap-2 items-center font-semibold">
              <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden /> Account deletion is
              permanent
            </p>
            <p className="text-sm break-words">Signed in as {user.email}</p>
            <details className="text-sm border-b pb-3">
              <summary className="cursor-pointer min-h-11 py-3 font-medium">
                Which records are affected?
              </summary>
              <p className="mb-2">
                Deleting this account removes access to your saved records, including
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Your profile, conversations and preferences</li>
                <li>Personal plans, goals, habits, routines and calendar</li>
                <li>Wellness entries, meal and exercise records</li>
                <li>Accountability links and imported records</li>
              </ul>
              <p className="mt-2">
                Keep any separate copies private. Manage connected services and subscriptions with
                their providers.
              </p>
            </details>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Save a copy first</CardTitle>
              <CardDescription>
                Download the supported sections and check the file before deleting. The file lists
                any sections DW could not retrieve.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                variant="outline"
                onClick={handleExportData}
                disabled={exporting || deleteAccountMutation.isPending}
                data-testid="button-export-data"
              >
                <Download className="h-4 w-4 mr-2" />
                {exporting ? "Preparing file…" : "Download My Data"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Confirm Deletion</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start space-x-3">
                <Checkbox
                  id="confirm-delete"
                  checked={confirmed}
                  onCheckedChange={(checked) => setConfirmed(checked === true)}
                  data-testid="checkbox-confirm-delete"
                />
                <div className="grid gap-1.5 leading-none">
                  <Label
                    htmlFor="confirm-delete"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    I understand this action cannot be undone
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Guest records and copies already downloaded are separate.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Button
                  variant="destructive"
                  onClick={handleDeleteClick}
                  disabled={!confirmed || exporting || deleteAccountMutation.isPending}
                  data-testid="button-delete-account-confirm"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  {deleteAccountMutation.isPending ? "Deleting..." : "Delete My Account"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setLocation("/settings")}
                  disabled={deleteAccountMutation.isPending}
                  data-testid="button-cancel-delete"
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </section>
      </div>

      <AlertDialog open={confirmed && showFinalDialog} onOpenChange={setShowFinalDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription className="break-words min-w-0">
              This will permanently delete the account for {user.email}. This action cannot be
              undone. You will be logged out immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleFinalConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Yes, Delete My Account
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
