// Aquecimento, cardio e mobilidade no plano de treino (Quadro #2660, Entrega 1): textos curtos para o paciente. PURO.
import type { PlanBlock } from "@/data/workoutData";

export const BLOCK_LABEL: Record<PlanBlock["kind"], string> = { aquecimento: "Aquecimento", cardio: "Cardio", mobilidade: "Mobilidade" };
const REGION: Record<string, string> = { quadril: "Quadril", tornozelo: "Tornozelo", coluna_toracica: "Coluna torácica", ombros: "Ombros", core: "Estabilidade de core", equilibrio: "Equilíbrio" };

export interface RawBlock {
  kind?: string | null;
  sets?: number | null;
  reps?: number | null;
  duration_seconds?: number | null;
  distance_m?: number | null;
  intensity?: string | null;
  hr_min?: number | null;
  hr_max?: number | null;
  mobility_region?: string | null;
  days?: string[] | null;
}
const DAYS: Array<[string, string]> = [["seg", "Seg"], ["ter", "Ter"], ["qua", "Qua"], ["qui", "Qui"], ["sex", "Sex"], ["sab", "Sáb"], ["dom", "Dom"]];
export const isBlockKind = (k: unknown): k is PlanBlock["kind"] => k === "aquecimento" || k === "cardio" || k === "mobilidade";

export function durationText(s: number): string {
  if (s < 60) return `${s} s`;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  if (h > 0) return m > 0 ? `${h} h ${m} min` : `${h} h`;
  return r > 0 ? `${m} min ${r} s` : `${m} min`;
}
export function blockSummary(b: RawBlock): string {
  const out: string[] = [];
  const sets = b.sets && b.sets > 0 ? b.sets : null;
  const reps = b.reps ? `${b.reps} ${b.reps === 1 ? "repetição" : "repetições"}` : null;
  if (sets && b.duration_seconds) out.push(`${sets} × ${durationText(b.duration_seconds)}`);
  else if (sets && reps) out.push(`${sets} × ${reps}`);
  else {
    if (b.duration_seconds) out.push(durationText(b.duration_seconds));
    if (reps) out.push(reps);
  }
  if (b.distance_m) out.push(`${String(Math.round(b.distance_m / 10) / 100).replace(".", ",")} km`);
  if (b.intensity) out.push(b.intensity);
  if (b.hr_min != null && b.hr_max != null) out.push(b.hr_min === b.hr_max ? `FC ${b.hr_min} bpm` : `FC ${b.hr_min}–${b.hr_max} bpm`);
  const region = b.mobility_region ? REGION[b.mobility_region] : null;
  if (region) out.push(region);
  const days = DAYS.filter(([k]) => b.days?.includes(k)).map(([, l]) => l);
  if (days.length) out.push(days.join(", "));
  return out.join(" · ");
}
export function weeklyText(times: number | null | undefined): string {
  if (!times) return "Na semana";
  if (times === 7) return "Todos os dias";
  return `${times} ${times === 1 ? "vez" : "vezes"} por semana`;
}
