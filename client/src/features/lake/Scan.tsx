import { isBundledIOS } from "@/lib/bundled-ios";
import { useWorkoutCamera,cameraLabels } from "@/hooks/use-workout-camera";
import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Camera, SwitchCamera, Upload } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { JourneyLink } from "@/lib/journey-navigation";
import { useBodyScanAvailability } from "@/hooks/use-body-scan-availability";
import { useAuth } from "@/hooks/use-auth";
import LocalPoseCoach from "@/components/local-pose-coach";
import type { CoachedMove } from "@/lib/local-pose";

function snapshot(source: HTMLVideoElement | HTMLImageElement) {
  const [w, h] =
    source instanceof HTMLVideoElement
      ? [source.videoWidth, source.videoHeight]
      : [source.naturalWidth, source.naturalHeight];
  if (!w || !h) throw new Error("No frame");
  const canvas = document.createElement("canvas"),
    scale = Math.min(1, 1360 / Math.max(w, h));
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error();
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}
export function CameraView({
  capture,
  move,
  setNumber,
}: {
  setNumber?:number;
  capture?: (image: string) => void;
  move?: CoachedMove;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const camera=useWorkoutCamera(ref);
  const on=camera.requested;
  const [ready,setReady]=useState(false);
  const [error,fail]=useState("");
  const front=camera.facing==="user";
  const active=ready&&!!camera.facing;
  // Reveal the coaching cue with the preview once per camera start or flip.
  // Never move the screen in response to the user's movement or a rep update.
  useEffect(() => {
    if (!active || !move) return;
    const frame = requestAnimationFrame(() => {
      ref.current?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [active, camera.facing, move]);

  function start(open:boolean){
    setReady(false);
    if(open)camera.openCamera(capture?"environment":"user");
    else camera.closeCamera();
  }
  return (
    <div className="dw-stack">
      {on && (
        <>
          <video
            className="rounded-xl w-full max-h-72 bg-black/30"
            style={{
              transform: front ? "scaleX(-1)" : "",
              ...(move ? { maxHeight: "min(18rem, 32dvh)", objectFit: "contain" as const } : {}),
            }}
            muted
            playsInline
            autoPlay
            aria-label={front?"Front camera preview":"Camera preview"}
            onLoadedData={()=>setReady(true)}
            onPlaying={()=>setReady(true)}
            onError={()=>{fail("Camera unavailable. Reopen the preview or continue manually.");start(false)}}
            ref={ref}
          />
          <small role="status">{active?cameraLabels[camera.facing!] + " · Preview on this device":"Opening camera…"}</small>
          {move && active && <LocalPoseCoach key={camera.facing} video={ref} move={move} setNumber={setNumber} />}
        </>
      )}
      <div className="dw-actions">
        <button
          onClick={() => {
            fail("");
            setReady(false);
            start(!on);
          }}
        >
          <Camera size={18} />
          {on ? "Close camera" : capture ? "Open camera" : move ? "Camera coaching" : "Use mirror"}
        </button>
        {on && camera.canSwitch && (
          <button
            onClick={() => {
              setReady(false);
              fail("");camera.switchCamera();
            }}
          >
            <SwitchCamera size={18} />
            Flip
          </button>
        )}
        {on && capture && (
          <button
            disabled={!active}
            className="dw-primary"
            onClick={() => {
              try {
                capture(snapshot(ref.current!));
                start(false);
              } catch {
                fail("Wait for a clear camera view.");
              }
            }}
          >
            Capture
          </button>
        )}
      </div>
      {(error || camera.message) && <small role="alert">{error || (on?camera.message:"Camera unavailable. "+camera.message)}</small>}
    </div>
  );
}

export function Scan({
  purpose,
  onRead,
}: {
  purpose: "kitchen" | "label" | "machine" | "chat";
  onRead: (v: string) => void;
}) {
  const [photo, set] = useState(""),
    [error, warn] = useState("");
  const { user } = useAuth();
  // Image reading and body feedback share the same provider and local-only gate.
  const vision = useBodyScanAvailability(!!user && !!photo);
  const query = useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: async () => {
      const r = await apiRequest("POST", "/api/visual-reading", { purpose, photo, consent: true });
      const data = await r.json();
      if (!data.text) throw new Error("No reading");
      return String(data.text);
    },
  });
  function reset() {
    set("");
    warn("");
    query.reset();
  }
  return (
    <div className="dw-stack">
      {!photo ? (
        <>
          <CameraView capture={set} />
          <label className="dw-chip cursor-pointer">
            <Upload size={16} className="inline" /> Choose photo
            <input
              className="sr-only"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={async (e) => {
                const file = e.currentTarget.files?.[0];
                if (!file) return;
                const img = new Image();
                const url = URL.createObjectURL(file);
                try {
                  if (file.size > 16000000) throw new Error();
                  img.src = url;
                  await img.decode();
                  set(snapshot(img));
                  warn("");
                } catch {
                  warn("Choose a readable photo under 16 MB.");
                } finally {
                  URL.revokeObjectURL(url);
                }
              }}
            />
          </label>
        </>
      ) : (
        <>
          <img className="max-h-56 mx-auto rounded-xl" src={photo} alt="Review before sharing" />
          <small>
            {query.data
              ? "Review this reading against the original."
              : !user
                ? "This photo will be discarded when you leave."
                : vision.fetchStatus === "paused"
                  ? "Reconnect to check image reading or enter details manually."
                  : vision.isPending
                    ? "Checking image reading…"
                    : vision.isError || !vision.data?.available
                      ? "Image reading is unavailable. Discard this photo and enter the details manually."
                      : "Only this frame goes to the AI service when you send it. Keep faces and personal details out of view."}
          </small>
          <div className="dw-actions">
            {!user && isBundledIOS() ? (
              <small>Image reading needs a connected service. Discard the photo to enter details manually.</small>
            ) : !user ? (
              <JourneyLink
                className="dw-chip"
                href={"/login?returnTo=" + encodeURIComponent(window.location.pathname)}
              >
                Sign in and select a new photo
              </JourneyLink>
            ) : vision.isError || vision.data?.available === false ? (
              <button disabled={vision.isFetching} onClick={() => void vision.refetch()}>
                Check again
              </button>
            ) : (
              vision.data?.available &&
              !query.data && (
                <button
                  className="dw-primary"
                  disabled={query.isPending}
                  onClick={() => query.mutate()}
                >
                  {query.isPending ? "Reading…" : "Send photo to DW"}
                </button>
              )
            )}
            <button disabled={query.isPending} onClick={reset}>
              Discard
            </button>
          </div>
          {query.isError && (
            <small role="alert">
              Couldn’t read the photo. Retry or enter the details manually.
            </small>
          )}
          {query.data && (
            <>
              <p>{query.data}</p>
              <small>
                Check the original. A camera can miss text, ingredients or equipment details.
              </small>
              <button
                className="dw-chip"
                onClick={() => {
                  onRead(query.data);
                  reset();
                }}
              >
                Use this reading
              </button>
            </>
          )}
        </>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
