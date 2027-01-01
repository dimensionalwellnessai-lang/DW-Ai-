import { useState, useEffect, useRef } from "react";
import { useBodyScanAvailability } from "@/hooks/use-body-scan-availability";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { ChevronRight, ChevronLeft, Check, User, Target, Ruler, Image, X, Upload } from "lucide-react";
import { 
  getBodyProfile, 
  saveBodyProfile,
  saveBodyScanDraft,
  getBodyScanDraft,
  clearBodyScanDraft,
  getUseMetricUnits,
  setUseMetricUnits,
  type BodyProfile,
  type BodyGoal,
  type BodyPhoto
} from "@/lib/guest-storage";

interface BodyScanDialogProps {
  open: boolean;
  onClose: () => void;
  onComplete: () => void;
  ownerId?: string;
}

const BODY_GOALS: { id: BodyGoal; label: string; description: string }[] = [
  { id: "slim_fit", label: "Lean & Fit", description: "Lower body fat, feel lighter" },
  { id: "build_muscle", label: "Build Strength", description: "More muscle, more power" },
  { id: "tone", label: "Tone Up", description: "Define what's there" },
  { id: "maintain", label: "Stay Here", description: "Keep what's working" },
  { id: "endurance", label: "Endurance", description: "Cardio, stamina, energy" },
  { id: "custom", label: "Something Else", description: "You've got your own vision" },
];

const FOCUS_AREAS = [
  "Core",
  "Upper Body",
  "Lower Body",
  "Full Body",
  "Back & Posture",
  "Arms",
  "Flexibility",
  "Cardio",
];

const ENERGY_LEVELS = [
  { id: "low", label: "Running low", description: "Tired, depleted" },
  { id: "fluctuating", label: "Up and down", description: "Varies day to day" },
  { id: "stable", label: "Pretty steady", description: "Consistent" },
  { id: "high", label: "Energized", description: "Feeling strong" },
];

const POSE_INSTRUCTIONS = [
  { pose: "front" as const, label: "Front View", instruction: "Stand facing the camera with arms relaxed at your sides" },
  { pose: "side" as const, label: "Side View", instruction: "Turn to show your side profile" },
  { pose: "back" as const, label: "Back View", instruction: "Turn to show your back" },
];

function emptyBodyProfile(): BodyProfile {
  return {
    currentState: "",
    bodyGoal: null,
    focusAreas: [],
    measurements: {},
    energyLevel: "",
    notes: "",
    photos: [],
    updatedAt: Date.now(),
  };
}

async function readLocalPhoto(file: File): Promise<string> {
  if (!file.type.startsWith("image/") || file.size > 25_000_000) {
    throw new Error("Choose an image under 25 MB.");
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new window.Image();
    image.src = url;
    await image.decode();
    const ratio = Math.min(1, 960 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * ratio);
    canvas.height = Math.round(image.naturalHeight * ratio);
    const context = canvas.getContext("2d");
    if (!context || !canvas.width || !canvas.height) throw new Error("Unable to open image");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.78);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function BodyScanDialog({ open, onClose, onComplete, ownerId }: BodyScanDialogProps) {
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState(emptyBodyProfile);
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [consent, setConsent] = useState(false);
  const photoRequest = useRef<symbol>();
  const ai = useBodyScanAvailability(open && step === 5 && !!ownerId);
  const [useMetric, setUseMetricLocal] = useState(() => getUseMetricUnits());
  const [heightFt, setHeightFt] = useState<string>("");
  const [heightIn, setHeightIn] = useState<string>("");

  const handleUnitToggle = (checked: boolean) => {
    setUseMetricLocal(checked);
    setUseMetricUnits(checked);
  };
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [currentPose, setCurrentPose] = useState<"front" | "side" | "back">("front");

  useEffect(() => {
    if (open) {
      const existing = getBodyProfile(ownerId);
      const draft = getBodyScanDraft(ownerId);
      let loadedProfile: BodyProfile | null = null;
      if (draft && draft.savedAt && (!existing?.updatedAt || draft.savedAt > existing.updatedAt)) {
        loadedProfile = {
          currentState: draft.currentState || "",
          bodyGoal: draft.bodyGoal || null,
          focusAreas: draft.focusAreas || [],
          measurements: draft.measurements || {},
          energyLevel: draft.energyLevel || "",
          notes: draft.notes || "",
          photos: draft.photos || [],
          updatedAt: draft.savedAt || Date.now(),
        };
        setProfile(loadedProfile);
      } else {
        loadedProfile = existing;
        setProfile(existing ?? emptyBodyProfile());
      }
      // Initialize ft/in from stored heightCm (imperial)
      const heightCm = loadedProfile?.measurements?.heightCm;
      if (heightCm) {
        const totalInches = heightCm / 2.54;
        setHeightFt(String(Math.floor(totalInches / 12)));
        setHeightIn(String(Math.round(totalInches % 12)));
      } else {
        setHeightFt("");
        setHeightIn("");
      }
      setStep(0);
      setCurrentPose("front");
      setMessage("");
      setFeedback("");
      setPhotoBusy(false);
      setConsent(false);
    }
    return () => { photoRequest.current = undefined; };
  }, [open, ownerId]);

  // Auto-save body scan progress (debounced)
  useEffect(() => {
    if (!open || step === 0) return;
    const timer = setTimeout(() => {
      try { saveBodyScanDraft(profile, ownerId); }
      catch { setMessage("This device could not save your draft. Try removing a photo before saving."); }
    }, 500);
    return () => clearTimeout(timer);
  }, [profile, open, ownerId, step]);

  function saveProfile(afterSave: () => void) {
    try {
      saveBodyProfile(profile, ownerId);
      clearBodyScanDraft(ownerId);
      afterSave();
    } catch {
      setMessage("This device could not save your profile. Try removing a photo before saving.");
    }
  }

  const handleComplete = () => saveProfile(onComplete);
  const handleSkipToEnd = () => saveProfile(onClose);
  
  const handleSkipPhotoStep = () => {
    setStep(6);
  };

  const toggleFocusArea = (area: string) => {
    const areas = profile.focusAreas.includes(area)
      ? profile.focusAreas.filter(a => a !== area)
      : [...profile.focusAreas, area];
    setProfile({ ...profile, focusAreas: areas });
  };

  const removePhoto = (photoId: string) => {
    const photos = (profile.photos || []).filter(p => p.id !== photoId);
    setProfile({ ...profile, photos });
  };

  const getPhotoForPose = (pose: "front" | "side" | "back") => {
    return (profile.photos || []).find(p => p.pose === pose);
  };

  async function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || photoRequest.current) return;
    const request = Symbol("local-photo");
    photoRequest.current = request;
    setPhotoBusy(true);
    setFeedback("");
    setMessage("");
    setConsent(false);
    try {
      const dataUrl = await readLocalPhoto(file);
      if (photoRequest.current !== request) return;
      setProfile((previous) => ({
        ...previous,
        photos: [...(previous.photos ?? []).filter((photo) => photo.pose !== currentPose),
          { id: Date.now().toString(), dataUrl, pose: currentPose, capturedAt: Date.now() }],
      }));
    } catch {
      if (photoRequest.current === request) setMessage("This photo could not be opened. Try a JPEG, PNG, or WebP image under 25 MB.");
    } finally {
      if (photoRequest.current === request) {
        photoRequest.current = undefined;
        setPhotoBusy(false);
      }
    }
  }

  async function analyzeSelectedPhoto() {
    const photo = getPhotoForPose(currentPose);
    if (!ai.data?.available || !consent || !photo || photoRequest.current) return;
    const request = Symbol("photo-analysis");
    photoRequest.current = request;
    setPhotoBusy(true);
    setFeedback("");
    setMessage("");
    try {
      const response = await apiRequest("POST", "/api/body-scan/analyze", {
        photoDataUrl: photo.dataUrl,
        photoConsent: true,
        bodyGoal: profile.bodyGoal,
      });
      const result: { analysis?: unknown } = await response.json();
      if (typeof result.analysis !== "string" || !result.analysis.trim()) throw new Error("Empty feedback");
      if (photoRequest.current === request) setFeedback(result.analysis);
    } catch {
      if (photoRequest.current === request) setMessage("AI feedback is unavailable right now. Your local profile and photo are available.");
    } finally {
      if (photoRequest.current === request) {
        photoRequest.current = undefined;
        setPhotoBusy(false);
        setConsent(false);
      }
    }
  }

  const getDisplayHeightCm = (): string => {
    const heightCm = profile.measurements?.heightCm;
    if (!heightCm) return "";
    return String(heightCm);
  };

  const getDisplayWeight = (): string => {
    const weightKg = profile.measurements?.weightKg;
    if (!weightKg) return "";
    if (useMetric) return String(weightKg);
    return String(Math.round(weightKg * 2.20462));
  };

  const handleHeightCmChange = (value: string) => {
    if (!value) {
      setProfile({ ...profile, measurements: { ...profile.measurements, heightCm: undefined } });
      return;
    }
    const num = Number(value);
    if (!isNaN(num) && num > 0) {
      setProfile({ ...profile, measurements: { ...profile.measurements, heightCm: num } });
    }
  };

  const handleHeightFtChange = (value: string) => {
    setHeightFt(value);
    const ft = Number(value) || 0;
    const inches = Number(heightIn) || 0;
    const totalIn = ft * 12 + inches;
    if (totalIn > 0) {
      setProfile({ ...profile, measurements: { ...profile.measurements, heightCm: Math.round(totalIn * 2.54) } });
    } else {
      setProfile({ ...profile, measurements: { ...profile.measurements, heightCm: undefined } });
    }
  };

  const handleHeightInChange = (value: string) => {
    setHeightIn(value);
    const ft = Number(heightFt) || 0;
    const inches = Number(value) || 0;
    const totalIn = ft * 12 + inches;
    if (totalIn > 0) {
      setProfile({ ...profile, measurements: { ...profile.measurements, heightCm: Math.round(totalIn * 2.54) } });
    } else {
      setProfile({ ...profile, measurements: { ...profile.measurements, heightCm: undefined } });
    }
  };

  const handleWeightChange = (value: string) => {
    if (!value) {
      setProfile({ ...profile, measurements: { ...profile.measurements, weightKg: undefined } });
      return;
    }
    const num = Number(value);
    if (!isNaN(num) && num > 0) {
      const weightKg = useMetric ? num : Math.round(num / 2.20462);
      setProfile({ ...profile, measurements: { ...profile.measurements, weightKg } });
    }
  };

  const showNav = step > 0 && step < 6;
  const totalSteps = 6;

  const renderStep = () => {
    switch (step) {
      case 0:
        return (
          <div className="text-center space-y-6 py-4">
            <div className="w-16 h-16 mx-auto bg-primary/10 rounded-full flex items-center justify-center">
              <User className="w-8 h-8 text-primary" />
            </div>
            <div>
              <h3 className="text-xl font-display font-semibold mb-2">Quick Body Check-In</h3>
              <p className="text-muted-foreground">
                This helps me personalize your workouts and meal plans. Everything here is optional.
              </p>
            </div>
            <Button onClick={() => setStep(1)} className="w-full" data-testid="button-start-body-scan">
              Let's do it
            </Button>
            <button
              onClick={onClose}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
              data-testid="button-skip-body-scan"
            >
              Not right now
            </button>
          </div>
        );

      case 1:
        return (
          <div className="space-y-4">
            <div className="text-center mb-4">
              <h3 className="text-lg font-display font-semibold">How's your body feeling lately?</h3>
              <p className="text-sm text-muted-foreground">Be honest. This helps me calibrate.</p>
            </div>
            <Textarea
              value={profile.currentState}
              onChange={(e) => setProfile({ ...profile, currentState: e.target.value })}
              placeholder="e.g., I've been feeling sluggish, my back hurts sometimes, I want more energy..."
              className="min-h-[120px]"
              data-testid="input-current-state"
            />
            <div className="pt-2">
              <p className="text-sm text-muted-foreground mb-3">How's your energy been lately?</p>
              <div className="grid grid-cols-2 gap-2">
                {ENERGY_LEVELS.map((level) => (
                  <button
                    key={level.id}
                    onClick={() => setProfile({ ...profile, energyLevel: level.id })}
                    className={`p-3 rounded-md text-left transition-colors ${
                      profile.energyLevel === level.id 
                        ? "bg-primary text-primary-foreground" 
                        : "bg-muted/50 hover-elevate"
                    }`}
                    data-testid={`button-energy-${level.id}`}
                  >
                    <div className="font-medium text-sm">{level.label}</div>
                    <div className={`text-xs ${profile.energyLevel === level.id ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                      {level.description}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-4">
            <div className="text-center mb-4">
              <Target className="w-8 h-8 mx-auto text-primary mb-2" />
              <h3 className="text-lg font-display font-semibold">What are we working toward?</h3>
              <p className="text-sm text-muted-foreground">Pick what feels right for now.</p>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {BODY_GOALS.map((goal) => (
                <button
                  key={goal.id}
                  onClick={() => setProfile({ ...profile, bodyGoal: goal.id })}
                  className={`p-4 rounded-md text-left transition-colors ${
                    profile.bodyGoal === goal.id 
                      ? "bg-primary text-primary-foreground" 
                      : "bg-muted/50 hover-elevate"
                  }`}
                  data-testid={`button-goal-${goal.id}`}
                >
                  <div className="font-medium">{goal.label}</div>
                  <div className={`text-sm ${profile.bodyGoal === goal.id ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                    {goal.description}
                  </div>
                </button>
              ))}
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-4">
            <div className="text-center mb-4">
              <h3 className="text-lg font-display font-semibold">Where do you want to focus?</h3>
              <p className="text-sm text-muted-foreground">Pick as many as apply.</p>
            </div>
            <div className="flex flex-wrap gap-2 justify-center">
              {FOCUS_AREAS.map((area) => (
                <Badge
                  key={area}
                  variant={profile.focusAreas.includes(area) ? "default" : "outline"}
                  className="cursor-pointer py-2 px-3"
                  onClick={() => toggleFocusArea(area)}
                  data-testid={`badge-focus-${area.toLowerCase().replace(/\s+/g, "-")}`}
                >
                  {area}
                </Badge>
              ))}
            </div>
          </div>
        );

      case 4:
        return (
          <div className="space-y-4">
            <div className="text-center mb-4">
              <Ruler className="w-8 h-8 mx-auto text-primary mb-2" />
              <h3 className="text-lg font-display font-semibold">Optional: Measurements</h3>
              <p className="text-sm text-muted-foreground">
                This can help with more specific recommendations, but it's completely optional
              </p>
            </div>
            <div className="space-y-4">
              <div className="flex items-center justify-center gap-3 py-2">
                <span className={`text-sm ${!useMetric ? "font-medium" : "text-muted-foreground"}`}>Imperial</span>
                <Switch
                  checked={useMetric}
                  onCheckedChange={handleUnitToggle}
                  data-testid="switch-unit-toggle"
                />
                <span className={`text-sm ${useMetric ? "font-medium" : "text-muted-foreground"}`}>Metric</span>
              </div>
              <div className={`grid gap-4 ${useMetric ? "grid-cols-2" : "grid-cols-3"}`}>
                {useMetric ? (
                  <div className="space-y-2">
                    <Label htmlFor="height-cm">Height (cm)</Label>
                    <Input
                      id="height-cm"
                      type="text"
                      inputMode="numeric"
                      placeholder="170"
                      value={getDisplayHeightCm()}
                      onChange={(e) => handleHeightCmChange(e.target.value)}
                      data-testid="input-height-cm"
                    />
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="height-ft">Height (ft)</Label>
                      <Input
                        id="height-ft"
                        type="text"
                        inputMode="numeric"
                        placeholder="5"
                        value={heightFt}
                        onChange={(e) => handleHeightFtChange(e.target.value)}
                        data-testid="input-height-ft"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="height-in">Inches (in)</Label>
                      <Input
                        id="height-in"
                        type="text"
                        inputMode="numeric"
                        placeholder="7"
                        value={heightIn}
                        onChange={(e) => handleHeightInChange(e.target.value)}
                        data-testid="input-height-in"
                      />
                    </div>
                  </>
                )}
                <div className="space-y-2">
                  <Label htmlFor="weight">Weight ({useMetric ? "kg" : "lbs"})</Label>
                  <Input
                    id="weight"
                    type="text"
                    inputMode="decimal"
                    placeholder={useMetric ? "70" : "154"}
                    value={getDisplayWeight()}
                    onChange={(e) => handleWeightChange(e.target.value)}
                    data-testid="input-weight"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="notes">Any other notes?</Label>
                <Textarea
                  id="notes"
                  placeholder="Injuries, limitations, or anything else we should know..."
                  value={profile.notes}
                  onChange={(e) => setProfile({ ...profile, notes: e.target.value })}
                  data-testid="input-body-notes"
                />
              </div>
            </div>
          </div>
        );

      case 5:
        return (
          <div className="space-y-4">
            <div className="text-center mb-4">
              <Image className="w-8 h-8 mx-auto text-primary mb-2" />
              <h3 className="text-lg font-display font-semibold">Optional: Body Photos</h3>
              <p className="text-sm text-muted-foreground">
                Choose optional progress photos from your device. They stay here unless you choose to send one for AI feedback.
              </p>
            </div>
            
            <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  {POSE_INSTRUCTIONS.map((poseInfo) => {
                    const photo = getPhotoForPose(poseInfo.pose);
                    return (
                      <div key={poseInfo.pose} className="text-center">
                        <div className="aspect-square rounded-md bg-muted/50 flex items-center justify-center overflow-hidden relative">
                          {photo ? (
                            <>
                              <img 
                                src={photo.dataUrl} 
                                alt={poseInfo.label} 
                                className="w-full h-full object-cover"
                              />
                              <button
                                onClick={() => removePhoto(photo.id)}
                                className="absolute top-1 right-1 w-6 h-6 bg-background/80 rounded-full flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                data-testid={`button-remove-photo-${poseInfo.pose}`}
                                aria-label={`Remove photo for ${poseInfo.label}`}
                              >
                                <X className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </>
                          ) : (
                            <Image className="w-8 h-8 text-muted-foreground" />
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground mt-1 block">{poseInfo.label}</span>
                      </div>
                    );
                  })}
                </div>
                
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileUpload}
                  data-testid="input-photo-upload"
                />
                
                <div className="space-y-3">
                  <Button 
                    onClick={() => fileInputRef.current?.click()}
                    disabled={photoBusy}
                    variant="outline" 
                    className="w-full" 
                    data-testid="button-choose-photo"
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    Choose Photo
                  </Button>
                  
                  <p className="text-xs text-center text-muted-foreground">
                    Select an existing photo from your device
                  </p>
                </div>
                
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <span>Uploading for:</span>
                  <div className="flex gap-1">
                    {POSE_INSTRUCTIONS.map((poseInfo) => (
                      <Button
                        key={poseInfo.pose}
                        variant={currentPose === poseInfo.pose ? "default" : "ghost"}
                        size="sm"
                        onClick={() => {
                          setCurrentPose(poseInfo.pose);
                          setConsent(false);
                          setFeedback("");
                        }}
                        disabled={photoBusy}
                        data-testid={`button-select-pose-${poseInfo.pose}`}
                      >
                        {poseInfo.label}
                      </Button>
                    ))}
                  </div>
                </div>
                
                {ownerId && ai.isPending && <p role="status" className="text-xs">Checking AI photo feedback availability…</p>}
                {!ai.isPending && !ai.data?.available && (
                  <p className="text-xs text-muted-foreground">AI photo feedback is unavailable. You can still save your profile and progress photos on this device.</p>
                )}
                {!ownerId && (
                  <p className="text-xs text-muted-foreground">You can save progress photos as a guest. AI photo feedback requires an account and an available service.</p>
                )}
                {ai.data?.available && getPhotoForPose(currentPose) && (
                  <div className="space-y-2 rounded-md border p-3">
                    <label className="flex min-h-11 items-center gap-2 text-sm">
                      <input type="checkbox" checked={consent} disabled={photoBusy}
                        onChange={(event) => setConsent(event.target.checked)} />
                      Send the selected photo to the AI service for feedback
                    </label>
                    <Button type="button" variant="outline" className="min-h-11"
                      disabled={!consent || photoBusy} onClick={() => void analyzeSelectedPhoto()}>
                      {photoBusy ? "Working…" : "Get photo feedback"}
                    </Button>
                    {feedback && <p className="text-sm" role="status">{feedback}</p>}
                  </div>
                )}
                <button
                  onClick={handleSkipPhotoStep}
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors w-full text-center"
                  data-testid="button-skip-photos"
                >
                  Skip photos
                </button>
            </div>
          </div>
        );

      case 6:
        return (
          <div className="text-center space-y-6 py-4">
            <div className="w-16 h-16 mx-auto bg-emerald-500/10 rounded-full flex items-center justify-center">
              <Check className="w-8 h-8 text-emerald-500" />
            </div>
            <div>
              <h3 className="text-xl font-display font-semibold mb-2">Got it</h3>
              <p className="text-muted-foreground">
                We'll use this to personalize your workouts and meal suggestions. You can update this anytime.
              </p>
            </div>
            <Button onClick={handleComplete} className="w-full" data-testid="button-finish-body-scan">
              Sounds good
            </Button>
          </div>
        );

      default:
        return null;
    }
  };

  const handleDialogClose = () => {
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleDialogClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="sr-only">Body Scan</DialogTitle>
          <DialogDescription className="sr-only">
            Tell us about your body goals and preferences
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/40 rounded-lg px-2.5 py-1.5 -mt-1 mb-0.5" data-testid="text-body-scan-privacy-notice">
          <svg className="h-3 w-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 11c0-1.657-1.343-3-3-3s-3 1.343-3 3 1.343 3 3 3 3-1.343 3-3zm0 0c0-1.657 1.343-3 3-3s3 1.343 3 3-1.343 3-3 3-3-1.343-3-3zm-7 8a7 7 0 0114 0H5z" />
          </svg>
          Your profile and draft are saved on this device. AI feedback is optional and sends only the selected photo and your goal when you approve it.
        </div>

        {message && <p role="status" className="px-1 text-sm">{message}</p>}

        {showNav && (
          <div className="flex items-center justify-between gap-2 mb-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setStep(step - 1)}
              data-testid="button-prev-step"
            >
              <ChevronLeft className="w-4 h-4 mr-1" />
              Back
            </Button>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((s) => (
                <div
                  key={s}
                  className={`h-1.5 w-5 rounded-full transition-colors ${
                    s <= step ? "bg-primary" : "bg-muted"
                  }`}
                />
              ))}
            </div>
            <button
              onClick={handleSkipToEnd}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
              data-testid="button-skip-step"
            >
              Skip all
            </button>
          </div>
        )}

        <ScrollArea className="max-h-[60vh]">
          {renderStep()}
        </ScrollArea>

        {showNav && step < 6 && (
          <div className="mt-6">
            <Button
              onClick={() => setStep(step + 1)}
              className="w-full"
              data-testid="button-next-step"
            >
              Next
              <ChevronRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
