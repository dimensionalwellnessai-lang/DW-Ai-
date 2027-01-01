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
  const { user } = useAuth();
  const [confirmedOwner,confirm]=useState<string>();
  const confirmed=!!user?.id&&confirmedOwner===user.id;
  const setConfirmed=(value:boolean)=>confirm(value?user?.id:undefined);
  const [showFinalDialog, setShowFinalDialog] = useState(false);

  const deleteAccountMutation = useMutation({
    mutationFn: async (_ownerId: string) => {
      const response = await fetch("/api/auth/delete-account", {
        method: "DELETE",headers:{"X-DWAI-Owner":_ownerId},
        credentials: "include",
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to delete account");
      }
      
      return response.json();
    },
    onSuccess: (_response, ownerId) => {
      queryClient.clear();
      try { clearDeletedAccountDeviceState(ownerId); } catch { /* Browser storage can be unavailable. */ }
      toast({
        title: "Account deleted",
        description: "Your account has been deleted.",
      });
      setLocation("/login");
    },
    onError: (error: Error) => {
      toast({
        title: "Deletion failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleExportData = async () => {
    try {
      if(!user?.id)throw Error("Sign in first");
      const data = await collectAccountExport(fetch, user.id);
      if (!data.exportStatus.availableSections.length) {
        throw new Error("No export sections are available");
      }

      // Create downloadable JSON file
      const dataStr = JSON.stringify(data, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `dwai-data-export-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast({
        title: data.exportStatus.complete ? "Data exported" : "Partial data exported",
        description: data.exportStatus.complete
          ? "All requested sections are included in your JSON file."
          : `Your file includes the available sections. ${data.exportStatus.unavailableSections.length} could not be retrieved; see exportStatus and retry before deleting your account.`,
        ...(data.exportStatus.complete ? {} : { variant: "destructive" as const }),
      });
    } catch (error) {
      toast({
        title: "Export failed",
        description: "Could not export your data. Please try again.",
        variant: "destructive",
      });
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

      <div className="flex-1 overflow-auto">
        <main className="p-4 max-w-2xl mx-auto space-y-4">
        <Card className="border-destructive">
          <CardHeader>
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              <div>
                <CardTitle className="text-base text-destructive">Warning: This Action Cannot Be Undone</CardTitle>
                <CardDescription>
                  Deleting your account will permanently remove all your data from our systems.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">What will be deleted:</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
              <li>Your account and profile information</li>
              <li>All conversations with your wellness AI</li>
              <li>Goals, habits, and habit tracking data</li>
              <li>Mood logs and check-ins</li>
              <li>Wellness blueprints and baseline profiles</li>
              <li>Routines, tasks, and projects</li>
              <li>Calendar events and schedule blocks</li>
              <li>Meal plans and shopping lists</li>
              <li>Workout plans and body scans</li>
              <li>Challenges and progress tracking</li>
              <li>Wearable device connections and data</li>
              <li>Cosmic Insights charts and predictions</li>
              <li>All uploaded documents and attachments</li>
              <li>System preferences and settings</li>
              <li>All other personal wellness data</li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Export Your Data (Recommended)</CardTitle>
            <CardDescription>
              Download a copy of your wellness data before deleting your account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              onClick={handleExportData}
              data-testid="button-export-data"
            >
              <Download className="h-4 w-4 mr-2" />
              Download My Data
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
                  All my data will be permanently deleted from DW.ai servers.
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <Button
                variant="destructive"
                onClick={handleDeleteClick}
                disabled={!confirmed || deleteAccountMutation.isPending}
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
      </main>
      </div>

      <AlertDialog open={confirmed&&showFinalDialog} onOpenChange={setShowFinalDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete your account and all associated data.
              This action cannot be undone. You will be logged out immediately.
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
