import { useRef } from "react";
import { IconFlip, IconGrid, IconImage, IconTag, IconX } from "./icons";
import { useCamera } from "./useCamera";
import { compressFile, compressToJpeg } from "@/lib/plan51/photo/compress";
import type { ScanMode } from "@/lib/plan51/photo/api";

export interface MealChip { label: string; time: string }
interface Props {
  meal: MealChip; mode: ScanMode; onMode: (m: ScanMode) => void;
  onClose: () => void; onPickMeal: () => void;
  /** Recebe o JPEG já reduzido (≤ 1280 px) e o instante do toque, para medir até o resultado. */
  onShot: (file: File, tappedAt: number) => void;
  onFail: () => void;
}

const HINT: Record<ScanMode, string> = { prato: "Enquadre o prato inteiro, com boa luz", rotulo: "Enquadre a tabela nutricional do rótulo", codigo: "Enquadre o código de barras" };
const MODES: { id: ScanMode | "galeria"; label: string; icon?: JSX.Element }[] = [
  { id: "prato", label: "Prato" }, { id: "rotulo", label: "Rótulo", icon: <IconTag /> }, { id: "codigo", label: "Código", icon: <IconGrid /> }, { id: "galeria", label: "Galeria", icon: <IconImage /> },
];

export default function ScannerView({ meal, mode, onMode, onClose, onPickMeal, onShot, onFail }: Props) {
  const { videoRef, state, flip } = useCamera(true);
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);

  const fromFile = async (f: File | undefined) => {
    if (!f) return;
    const t = performance.now();
    try { onShot(await compressFile(f), t); } catch { onFail(); }
  };
  const shoot = async () => {
    const t = performance.now();
    const v = videoRef.current;
    if (state !== "live" || !v || !v.videoWidth) { camRef.current?.click(); return; }
    try { onShot(await compressToJpeg(Object.assign(v, { width: v.videoWidth, height: v.videoHeight })), t); } catch { onFail(); }
  };

  return (
    <div data-theme="dark" className="fixed inset-0 z-50 flex flex-col bg-surface text-foreground" data-testid="photo-scanner">
      <video ref={videoRef} playsInline muted className={`absolute inset-0 h-full w-full object-cover ${state === "live" ? "" : "hidden"}`} data-testid="photo-video" />
      <div className="absolute inset-0 bg-black/25" />
      <header className="relative flex items-center justify-between px-6 pt-6">
        <h1 className="text-xl font-medium">Scanner de comida</h1>
        <button type="button" aria-label="Fechar" onClick={onClose} className="grid h-12 w-12 place-items-center rounded-2xl bg-black/60"><IconX /></button>
      </header>
      <div className="relative mt-4 flex justify-center">
        <button type="button" onClick={onPickMeal} data-testid="photo-meal-chip" className="rounded-full bg-black/70 px-5 py-3 text-base">
          Para: <b>{meal.label}{meal.time ? ` · ${meal.time}` : ""}</b> <span className="ml-1 font-semibold text-action-text">trocar</span>
        </button>
      </div>
      <div className="relative flex flex-1 flex-col items-center justify-center gap-4 px-8">
        <div className="relative h-[52vw] max-h-[360px] min-h-[200px] w-full max-w-[360px]" aria-hidden>
          {["left-0 top-0 border-l-4 border-t-4 rounded-tl-2xl", "right-0 top-0 border-r-4 border-t-4 rounded-tr-2xl", "left-0 bottom-0 border-l-4 border-b-4 rounded-bl-2xl", "right-0 bottom-0 border-r-4 border-b-4 rounded-br-2xl"].map((c) => <span key={c} className={`absolute h-10 w-10 border-white ${c}`} />)}
        </div>
        <p className="rounded-full bg-black/60 px-4 py-2 text-center text-xs font-bold uppercase tracking-widest text-white/80" data-testid="photo-hint">
          {state === "unavailable" ? "Câmera indisponível: toque no botão para tirar a foto" : HINT[mode]}
        </p>
      </div>
      <nav aria-label="Modo" className="relative grid grid-cols-4 gap-2 px-6">
        {MODES.map((m) => {
          const on = m.id === mode;
          return (
            <button key={m.id} type="button" aria-pressed={on} onClick={() => (m.id === "galeria" ? galRef.current?.click() : onMode(m.id))}
              className={`flex h-[60px] flex-col items-center justify-center gap-1 rounded-2xl text-sm ${on ? "bg-ink font-semibold text-black" : "bg-surface-2"}`}>
              {m.icon}{m.label}
            </button>
          );
        })}
      </nav>
      <div className="relative flex items-center justify-center px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5">
        <button type="button" aria-label="Tirar foto" onClick={shoot} data-testid="photo-shutter" className="grid h-[84px] w-[84px] place-items-center rounded-full border-4 border-white">
          <span className="block h-[64px] w-[64px] rounded-full bg-action" />
        </button>
        {state === "live" && <button type="button" aria-label="Virar câmera" onClick={flip} className="absolute right-6 grid h-14 w-14 place-items-center rounded-full bg-black/60"><IconFlip /></button>}
      </div>
      <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" data-testid="photo-input-camera" onChange={(e) => { void fromFile(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={galRef} type="file" accept="image/*" className="hidden" data-testid="photo-input-gallery" onChange={(e) => { void fromFile(e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  );
}
