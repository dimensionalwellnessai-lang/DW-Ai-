import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Watch, Plus, Activity, Heart, TrendingUp, Loader2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";

interface WearableDevice {
  id: string;
  deviceType: string;
  deviceName: string | null;
  manufacturer?: string | null;
  isActive: boolean;
  source?: string | null;
  lastSyncedAt?: string;
}

interface WearableData {
  id: string;
  timestamp: string;
  heartRate?: number;
  stressLevel?: number;
  sleepQuality?: number;
  activityLevel?: number;
  detectedMood?: string;
  source?: string | null;
}

const DEVICE_TYPES = [
  { value: "smartwatch", label: "Smartwatch" },
  { value: "smart-ring", label: "Smart Ring" },
  { value: "fitness-tracker", label: "Fitness Tracker" },
];

export function WearableManager() {
  const { user } = useAuth();
  return user ? <OwnerWearables key={user.id} ownerId={user.id} /> : null;
}

function OwnerWearables({ ownerId }: { ownerId: string }) {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deviceType, setDeviceType] = useState("smartwatch");
  const [deviceName, setDeviceName] = useState("");
  const [manufacturer, setManufacturer] = useState("");

  const { data: devices = [], isLoading: devicesLoading, refetch: refetchDevices } = useQuery<WearableDevice[]>({
    queryKey: ["/api/wearables/devices", ownerId],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/wearables/devices");
      return res.json();
    },
  });

  const { data: wearablesResponse } = useQuery<{ data: WearableData[] }>({
    queryKey: ["/api/wearables/data", ownerId, "legacy"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/wearables/data?days=7&legacy=true");
      return res.json();
    },
  });
  const recentData: WearableData[] = (wearablesResponse?.data ?? []).slice(0, 10);

  const addDeviceMutation = useMutation({
    mutationFn: async (deviceData: { deviceType: string; deviceName: string; manufacturer?: string }) => {
      const res = await apiRequest("POST", "/api/wearables/devices", deviceData);
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Device Added",
        description: "Your device label is saved. You can connect or import readings from Wearables & Screen Time.",
      });
      setDialogOpen(false);
      setDeviceName("");
      setManufacturer("");
      refetchDevices();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to add wearable device. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleAddDevice = () => {
    if (!deviceName.trim()) {
      toast({
        title: "Device Name Required",
        description: "Please enter a name for your device.",
        variant: "destructive",
      });
      return;
    }
    addDeviceMutation.mutate({
      deviceType,
      deviceName: deviceName.trim(),
      manufacturer: manufacturer.trim() || undefined,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-4"
    >
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Watch className="h-5 w-5 text-primary" />
                <CardTitle>Wearable Devices</CardTitle>
              </div>
              <CardDescription>
                Manage device labels and connect supported sources.
              </CardDescription>
            </div>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Device
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Wearable Device</DialogTitle>
                  <DialogDescription>
                    Save a label for your device. To get readings, connect a supported account or import an export.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div className="space-y-2">
                    <Label htmlFor="device-type">Device Type</Label>
                    <Select value={deviceType} onValueChange={setDeviceType}>
                      <SelectTrigger id="device-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DEVICE_TYPES.map((type) => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="device-name">Device Name *</Label>
                    <Input
                      id="device-name"
                      placeholder="e.g., My Apple Watch"
                      value={deviceName}
                      onChange={(e) => setDeviceName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="manufacturer">Manufacturer (Optional)</Label>
                    <Input
                      id="manufacturer"
                      placeholder="e.g., Apple, Fitbit, Oura"
                      value={manufacturer}
                      onChange={(e) => setManufacturer(e.target.value)}
                    />
                  </div>
                  <Button
                    className="w-full"
                    onClick={handleAddDevice}
                    disabled={addDeviceMutation.isPending}
                  >
                    {addDeviceMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Adding...
                      </>
                    ) : (
                      "Add Device"
                    )}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button asChild variant="outline" size="sm">
            <Link href="/wearable-manager">Open wearable connections and imports</Link>
          </Button>
          {devicesLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : devices.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Watch className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p className="text-sm">No wearable devices saved</p>
            </div>
          ) : (
            <div className="space-y-3">
              {devices.map((device: WearableDevice) => (
                <div
                  key={device.id}
                  className="flex items-center justify-between p-3 rounded-lg border bg-card"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <Watch className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{device.deviceName || device.deviceType}</p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="capitalize">{device.deviceType.replace("-", " ")}</span>
                        {device.manufacturer && <span>• {device.manufacturer}</span>}
                        {device.source && device.lastSyncedAt && (
                          <span>
                            • Synced {new Date(device.lastSyncedAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={device.isActive ? "default" : "secondary"}>
                      {!device.source ? "Device label" : device.isActive ? "Enabled source" : "Disconnected"}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Biometric Data */}
      {recentData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-primary" />
              Saved manual and legacy readings
            </CardTitle>
            <CardDescription>Earlier readings without a verified source are marked below.</CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[200px]">
              <div className="space-y-2">
                {recentData.map((data: WearableData) => (
                  <div
                    key={data.id}
                    className="flex items-center justify-between p-3 rounded-lg border text-sm"
                  >
                    <div className="flex items-center gap-4">
                      <div className="text-xs text-muted-foreground">
                        {new Date(data.timestamp).toLocaleString()}
                        <p>{data.source === "manual" ? "Manual reading" : "Unverified source"}</p>
                      </div>
                      {data.heartRate && (
                        <div className="flex items-center gap-1">
                          <Heart className="h-3 w-3 text-red-500" />
                          <span>{data.heartRate} bpm</span>
                        </div>
                      )}
                      {data.stressLevel != null && (
                        <div className="flex items-center gap-1">
                          <TrendingUp className="h-3 w-3 text-orange-500" />
                          <span>Stress: {data.stressLevel}%</span>
                        </div>
                      )}
                    </div>
                    {data.detectedMood && (
                      <Badge variant="secondary" className="capitalize">
                        {data.detectedMood}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </motion.div>
  );
}
