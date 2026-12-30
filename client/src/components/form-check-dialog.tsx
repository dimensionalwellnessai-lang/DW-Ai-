import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cameraLabels, useWorkoutCamera } from "@/hooks/use-workout-camera";
import { useBodyScanAvailability } from "@/hooks/use-body-scan-availability";
import { apiRequest } from "@/lib/queryClient";
import { Camera, Loader2, RotateCcw, Sparkles, Volume2 } from "lucide-react";

interface FormCheckDialogProps {
  open: boolean;
  onClose: () => void;
  exerciseName?: string;
}

function calcMotion(a: ImageData, b: ImageData): number {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < a.data.length; i += 32) {
    sum += Math.abs(a.data[i] - b.data[i]);
    n++;
  }
  return n > 0 ? sum / n : 0;
}

export function FormCheckDialog({ open, onClose, exerciseName = "" }: FormCheckDialogProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const motionCanvasRef = useRef<HTMLCanvasElement>(null);
  const camera = useWorkoutCamera(videoRef);
  const closeCamera = camera.closeCamera;
  const analysisRequest = useRef<symbol>();
  const prevFrameRef = useRef<ImageData | null>(null);
  const motionHistRef = useRef<number[]>([]);
  const wasIncreasingRef = useRef(false);
  const lastRepTimeRef = useRef(0);
  const liveTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const motionTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const liveCountRef = useRef(8);

  const cameraActive = Boolean(camera.facing);
  const ai = useBodyScanAvailability(open && cameraActive);
  const providerAvailable = ai.data?.available === true;
  const [exercise, setExercise] = useState(exerciseName);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [allowAnalysis, setAllowAnalysis] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [liveCoach, setLiveCoach] = useState(false);
  const [liveCountdown, setLiveCountdown] = useState(8);
  const [repCount, setRepCount] = useState(0);
  const [repDetecting, setRepDetecting] = useState(false);

  useEffect(() => { setExercise(exerciseName); }, [exerciseName]);

  const stopAllTimers = useCallback(() => {
    if (liveTimerRef.current) { clearInterval(liveTimerRef.current); liveTimerRef.current = null; }
    if (motionTimerRef.current) { clearInterval(motionTimerRef.current); motionTimerRef.current = null; }
  }, []);

  useEffect(() => {
    if (open) return;
    stopAllTimers();
    closeCamera();
    setAllowAnalysis(false);
    setAnalysis(null);
    setRepCount(0);
    setRepDetecting(false);
    window.speechSynthesis?.cancel();
  }, [open, closeCamera, stopAllTimers]);

  useEffect(() => {
    if (cameraActive) return;
    analysisRequest.current = undefined;
    setIsAnalyzing(false);
    setLiveCoach(false);
    prevFrameRef.current = null;
    motionHistRef.current = [];
    wasIncreasingRef.current = false;
  }, [cameraActive]);

  const captureFrameAndAnalyze = useCallback(async () => {
    if (!providerAvailable || !allowAnalysis || !cameraActive || analysisRequest.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const request = Symbol("form-analysis");
    analysisRequest.current = request;
    setIsAnalyzing(true);
    setAnalysis(null);
    try {
      const scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const photoDataUrl = canvas.toDataURL("image/jpeg", 0.75);
      const response = await apiRequest("POST", "/api/body-scan/analyze", {
        photoDataUrl,
        photoConsent: true,
        exercise: exercise.trim() || "general exercise",
      });
      const result: { analysis?: unknown } = await response.json();
      if (analysisRequest.current !== request) return;
      if (typeof result.analysis !== "string" || !result.analysis.trim()) {
        throw new Error("Empty form feedback");
      }
      const text = result.analysis.trim();
      setAnalysis(text);
      if (!isMuted && window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text.slice(0, 300));
        utterance.rate = 0.95;
        window.speechSynthesis.speak(utterance);
      }
    } catch {
      if (analysisRequest.current !== request) return;
      setLiveCoach(false);
      setAnalysis("AI feedback is unavailable right now. You can keep using the camera and local rep estimate.");
    } finally {
      if (analysisRequest.current === request) {
        analysisRequest.current = undefined;
        setIsAnalyzing(false);
      }
    }
  }, [allowAnalysis, cameraActive, exercise, isMuted, providerAvailable]);

  // Live coach: re-analyze every 8 seconds
  useEffect(() => {
    if (liveTimerRef.current) { clearInterval(liveTimerRef.current); liveTimerRef.current = null; }
    if (!liveCoach || !cameraActive) {
      setLiveCountdown(8);
      liveCountRef.current = 8;
      return;
    }
    liveCountRef.current = 8;
    setLiveCountdown(8);
    liveTimerRef.current = setInterval(() => {
      liveCountRef.current -= 1;
      setLiveCountdown(liveCountRef.current);
      if (liveCountRef.current <= 0) {
        liveCountRef.current = 8;
        setLiveCountdown(8);
        captureFrameAndAnalyze();
      }
    }, 1000);
    return () => { if (liveTimerRef.current) clearInterval(liveTimerRef.current); };
  }, [liveCoach, cameraActive, captureFrameAndAnalyze]);

  // Rep counter: pixel-diff motion detection
  useEffect(() => {
    if (motionTimerRef.current) { clearInterval(motionTimerRef.current); motionTimerRef.current = null; }
    if (!repDetecting || !cameraActive) return;

    motionTimerRef.current = setInterval(() => {
      const video = videoRef.current;
      const mc = motionCanvasRef.current;
      if (!video || !mc || video.readyState < 2) return;

      mc.width = 160;
      mc.height = 120;
      const ctx = mc.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, 160, 120);
      const frame = ctx.getImageData(0, 0, 160, 120);

      if (prevFrameRef.current) {
        const motion = calcMotion(frame, prevFrameRef.current);
        const hist = motionHistRef.current;
        hist.push(motion);
        if (hist.length > 8) hist.shift();

        const smoothed = hist.reduce((a, b) => a + b, 0) / hist.length;
        const prevSmoothed = hist.length > 1
          ? hist.slice(0, -1).reduce((a, b) => a + b, 0) / (hist.length - 1)
          : smoothed;

        const isIncreasing = smoothed >= prevSmoothed;
        if (!isIncreasing && wasIncreasingRef.current && smoothed > 12) {
          const now = Date.now();
          if (now - lastRepTimeRef.current > 600) {
            setRepCount(c => c + 1);
            lastRepTimeRef.current = now;
          }
        }
        wasIncreasingRef.current = isIncreasing;
      }

      prevFrameRef.current = frame;
    }, 150);

    return () => { if (motionTimerRef.current) clearInterval(motionTimerRef.current); };
  }, [repDetecting, cameraActive]);

  const replayFeedback = useCallback(() => {
    if (!analysis || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(analysis.slice(0, 300));
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  }, [analysis]);

  const handleClose = () => {
    analysisRequest.current = undefined;
    setIsAnalyzing(false);
    setLiveCoach(false);
    window.speechSynthesis?.cancel();
    stopAllTimers();
    closeCamera();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) handleClose(); }}>
      <DialogContent className="max-h-[88dvh] max-w-md gap-3 overflow-y-auto p-4">
        <DialogHeader className="space-y-1 pr-8 text-left">
          <DialogTitle>Workout form check</DialogTitle>
          <DialogDescription>Use the camera to see your movement and estimate reps.</DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label htmlFor="form-check-exercise">Exercise</Label>
          <Input id="form-check-exercise" value={exercise} onChange={(event) => setExercise(event.target.value)}
            placeholder="Name the exercise" maxLength={100} />
        </div>

        {camera.requested && (
          <div className="relative overflow-hidden rounded-lg bg-black">
            <video ref={videoRef} aria-label="Workout camera preview" playsInline muted autoPlay
              className={`aspect-[4/3] max-h-[40dvh] w-full object-contain ${camera.facing === "user" ? "-scale-x-100" : ""}`} />
          </div>
        )}
        <canvas ref={canvasRef} className="hidden" />
        <canvas ref={motionCanvasRef} className="hidden" />

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" className="min-h-11" data-testid="button-start-camera"
            onClick={() => camera.requested ? closeCamera() : camera.openCamera("environment")}>
            <Camera className="mr-2 h-4 w-4" />
            {camera.requested ? "Turn off camera" : "Start camera"}
          </Button>
          {camera.canSwitch && (
            <Button type="button" variant="outline" className="min-h-11" data-testid="button-flip-camera"
              aria-disabled={!camera.facing} onClick={camera.switchCamera}>
              <RotateCcw className="mr-2 h-4 w-4" />
              {camera.switchFrom === "environment" ? "Switch to front camera" : "Switch to rear camera"}
            </Button>
          )}
          {cameraActive && (
            <Button type="button" variant="outline" className="min-h-11" aria-pressed={repDetecting}
              data-testid="button-toggle-reps" onClick={() => setRepDetecting((value) => !value)}>
              {repDetecting ? "Stop rep estimate" : "Estimate reps"}
            </Button>
          )}
        </div>
        {camera.requested && !cameraActive && <p className="text-sm" role="status">Opening camera…</p>}
        {camera.facing && <p className="text-sm text-muted-foreground">{cameraLabels[camera.facing]}</p>}
        {camera.message && <p className="text-sm" role="status">{camera.message}</p>}
        {repDetecting && cameraActive && (
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm">Estimated reps <strong>{repCount}</strong></p>
            <Button type="button" size="sm" variant="ghost" data-testid="button-reset-reps" onClick={() => setRepCount(0)}>
              Reset estimate
            </Button>
          </div>
        )}

        {cameraActive && (
          <div className="space-y-2 rounded-lg border p-3">
            {!providerAvailable && <p role="status" className="text-sm">{
              ai.isPending ? "Checking AI feedback availability…" : "AI feedback is unavailable. The camera and local rep estimate are ready."
            }</p>}
            <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
              <input type="checkbox" disabled={!providerAvailable} checked={allowAnalysis} onChange={(event) => {
                setAllowAnalysis(event.target.checked);
                if (!event.target.checked) {
                  analysisRequest.current = undefined;
                  setIsAnalyzing(false);
                  setLiveCoach(false);
                }
              }} />
              Allow DW to send camera frames for AI feedback
            </label>
            <p className="text-xs text-muted-foreground">
              A manual check sends one frame to the AI service. Auto feedback sends a frame about every eight seconds while enabled. Rep estimates stay on this device.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" className="min-h-11" onClick={captureFrameAndAnalyze}
                disabled={!providerAvailable || !allowAnalysis || isAnalyzing} data-testid="button-analyze-form">
                {isAnalyzing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                Analyze my form
              </Button>
              <Button type="button" variant="outline" className="min-h-11" disabled={!providerAvailable || !allowAnalysis}
                aria-pressed={liveCoach} data-testid="button-toggle-live-coach" onClick={() => setLiveCoach((value) => !value)}>
                {liveCoach ? "Stop auto feedback" : "Enable auto feedback"}
              </Button>
              <Button type="button" variant="outline" className="min-h-11" aria-pressed={isMuted}
                data-testid="button-toggle-mute" onClick={() => {
                  if (!isMuted) window.speechSynthesis?.cancel();
                  setIsMuted((value) => !value);
                }}>
                {isMuted ? "Unmute feedback" : "Mute feedback"}
              </Button>
            </div>
            {liveCoach && <p className="text-xs text-muted-foreground">Next frame in {liveCountdown}s</p>}
          </div>
        )}

        {(analysis || isAnalyzing) && (
          <div className="space-y-1 rounded-lg border p-3">
            <p className="text-sm font-medium">DW’s coaching</p>
            <p className="text-sm" role="status">{isAnalyzing ? "Analyzing this frame…" : analysis}</p>
            {analysis && window.speechSynthesis && (
              <Button type="button" className="min-h-11" size="sm" variant="outline"
                onClick={replayFeedback} data-testid="button-replay-feedback">
                <Volume2 className="mr-2 h-4 w-4" /> Read feedback
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
