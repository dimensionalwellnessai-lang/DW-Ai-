import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

export type CameraFacing = "user" | "environment";
type CameraRequest = { facing: CameraFacing; fallback?: CameraFacing };

export const cameraLabels: Record<CameraFacing, string> = {
  user: "Front camera",
  environment: "Rear camera",
};

function cameraError(error: unknown) {
  const name = cameraErrorName(error);
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Camera access is blocked. Allow access in your device or browser settings, then try again.";
  }
  if (name === "NotReadableError" || name === "AbortError") {
    return "The camera could not start. Close other apps using it and try again.";
  }
  return "Camera unavailable. You can continue without it.";
}

function cameraErrorName(error: unknown) {
  return typeof error === "object" && error !== null && "name" in error ? error.name : undefined;
}

export function useWorkoutCamera(video: RefObject<HTMLVideoElement>) {
  const [cameraRequest, setCameraRequest] = useState<CameraRequest>();
  const [preview, setPreview] = useState<{ request: CameraRequest; facing: CameraFacing }>();
  const [cameraMessage, setCameraMessage] = useState("");
  const release = useRef<() => void>();
  const activePreview = cameraRequest && preview?.request === cameraRequest ? preview : undefined;
  const switchFrom = activePreview?.facing ?? cameraRequest?.fallback;
  const canSwitch = Boolean(switchFrom && navigator.mediaDevices?.getSupportedConstraints?.().facingMode);

  const closeCamera = useCallback(() => {
    release.current?.();
    setCameraMessage("");
    setCameraRequest(undefined);
  }, []);

  const openCamera = useCallback((facing: CameraFacing = "user") => {
    release.current?.();
    setCameraMessage("");
    setCameraRequest({ facing });
  }, []);

  function switchCamera() {
    if (!activePreview) return;
    release.current?.();
    setCameraMessage("");
    const facing = activePreview.facing === "user" ? "environment" : "user";
    setCameraRequest({ facing, fallback: activePreview.facing });
  }

  useEffect(() => {
    const hide = () => { if (document.hidden) closeCamera(); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", closeCamera);
    window.addEventListener("dwai:interrupt-media", closeCamera);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", closeCamera);
      window.removeEventListener("dwai:interrupt-media", closeCamera);
    };
  }, [closeCamera]);

  useEffect(() => {
    if (!cameraRequest) return;
    const request = cameraRequest;
    const { facing, fallback } = request;
    const media = navigator.mediaDevices;
    const player = video.current;
    let closed = false;
    let stream: MediaStream | undefined;
    let track: MediaStreamTrack | undefined;

    function ended() {
      if (closed) return;
      stop();
      setCameraRequest(undefined);
      setCameraMessage("The camera disconnected. Open the camera to try again.");
    }

    async function getCamera(direction: CameraFacing, exact: boolean) {
      const feed = await media.getUserMedia({
        video: { facingMode: exact ? { exact: direction } : { ideal: direction } },
        audio: false,
      });
      const cameraTrack = feed.getVideoTracks()[0];
      const reported = cameraTrack?.getSettings().facingMode;
      if (!cameraTrack || cameraTrack.readyState === "ended" || (exact && reported && reported !== direction)) {
        feed.getTracks().forEach((item) => item.stop());
        throw new DOMException("The requested camera is unavailable.", "NotFoundError");
      }
      const actual = reported === "user" || reported === "environment" ? reported : direction;
      return { feed, track: cameraTrack, facing: actual, verified: !!reported };
    }

    async function startCamera() {
      try {
        if (!media?.getUserMedia || !player) {
          throw new DOMException("Camera is unavailable in this context.", "NotSupportedError");
        }
        let selected: Awaited<ReturnType<typeof getCamera>>;
        let message = "";
        try {
          selected = await getCamera(facing, Boolean(fallback));
        } catch (error) {
          const name = cameraErrorName(error);
          if (!fallback || closed || name === "NotAllowedError" || name === "SecurityError") {
            throw error;
          }
          selected = await getCamera(fallback, false);
          message = `${cameraLabels[facing]} is unavailable. ${cameraLabels[selected.facing]} is active.`;
        }
        if (closed) {
          selected.feed.getTracks().forEach((item) => item.stop());
          return;
        }
        stream = selected.feed;
        track = selected.track;
        track.addEventListener("ended", ended);
        player.srcObject = stream;
        setPreview({ request, facing: selected.facing });
        setCameraMessage(selected.verified ? message : "Lens direction could not be confirmed. Check the preview.");
      } catch (error) {
        if (!closed) {
          setCameraRequest(undefined);
          setCameraMessage(cameraError(error));
        }
      }
    }
    void startCamera();
    function stop() {
      if (closed) return;
      closed = true;
      track?.removeEventListener("ended", ended);
      if (player && player.srcObject === stream) player.srcObject = null;
      stream?.getTracks().forEach((item) => item.stop());
    }
    release.current = stop;
    return () => {
      stop();
      if (release.current === stop) release.current = undefined;
    };
  }, [cameraRequest, video]);

  return {
    requested: Boolean(cameraRequest),
    facing: activePreview?.facing,
    switchFrom,
    message: cameraMessage,
    canSwitch,
    openCamera,
    closeCamera,
    switchCamera,
  };
}
