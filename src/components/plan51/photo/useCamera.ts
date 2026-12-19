import { useCallback, useEffect, useRef, useState } from "react";

export type CameraState = "starting" | "live" | "unavailable";

/** Câmera traseira por getUserMedia. Sem permissão ou sem câmera: "unavailable" e a tela usa o input file (capture=environment). */
export function useCamera(active: boolean) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [state, setState] = useState<CameraState>("starting");
  const [facing, setFacing] = useState<"environment" | "user">("environment");

  const stop = useCallback(() => { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; }, []);

  useEffect(() => {
    if (!active) { stop(); return; }
    let cancelled = false;
    setState("starting");
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("sem câmera");
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1920 } }, audio: false });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        const v = videoRef.current;
        if (v) { v.srcObject = stream; await v.play().catch(() => undefined); }
        setState("live");
      } catch { if (!cancelled) setState("unavailable"); }
    })();
    return () => { cancelled = true; stop(); };
  }, [active, facing, stop]);

  return { videoRef, state, flip: () => setFacing((f) => (f === "environment" ? "user" : "environment")) };
}
