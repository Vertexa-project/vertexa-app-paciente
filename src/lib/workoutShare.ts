// Imagem do treino concluído para Story/WhatsApp e texto curto para o mural (Quadro #3017, entrega 3).
// Só dados do próprio treino: nome, duração, séries, volume, kcal estimada, data e a marca. Sem nome do paciente, foto, peso corporal ou dado de saúde.
// A imagem é desenhada em <canvas> no aparelho (mesmo caminho do cartão do resumo da semana, sem dependência nova).
import type { Workout } from "@/data/workoutData";
import { buildRecordPayload, type ExerciseNotes, type SetLogs } from "@/lib/workoutRecord";
import { MURAL_MAX_CHARS } from "@/lib/mural";
import { wrapLines } from "@/lib/weeklyCard";

export type WorkoutShareFormat = "story" | "feed" | "whatsapp";
export const SHARE_SIZES: Record<WorkoutShareFormat, { w: number; h: number }> = {
  story: { w: 1080, h: 1920 },
  feed: { w: 1080, h: 1080 },
  whatsapp: { w: 1080, h: 1080 },
};

export interface WorkoutShareData {
  title: string; // "Treino A · Costas e Bíceps"
  exercises: number;
  sets: number; // séries feitas
  minutes: number | null;
  volumeKg: number; // soma carga x repetições das séries feitas (0 = só peso do corpo)
  kcal: number | null;
  dateISO: string; // yyyy-mm-dd, dia local
  clinicName: string | null;
}

const KEY = "vertexa:last-workout-share";

/** Dados reais do treino que acabou de ser concluído (mesma conta do registro enviado ao servidor). */
export function buildWorkoutShareData(i: {
  workout: Workout; completedSets: Record<string, boolean[]>; setLogs: SetLogs; elapsedMinutes: number; clinicName?: string | null; now?: Date;
}): WorkoutShareData {
  const now = i.now ?? new Date();
  const p = buildRecordPayload({ workout: i.workout, completedSets: i.completedSets, setLogs: i.setLogs, notes: {} as ExerciseNotes, restAdjust: {}, clientId: "share", startedAtMs: 0, now });
  const volume = p.sets.reduce((n, s) => n + s.weightKg * s.repsDone, 0);
  const minutes = i.elapsedMinutes > 0 ? i.elapsedMinutes : i.workout.estimatedMinutes > 0 ? i.workout.estimatedMinutes : null;
  return {
    title: p.workoutName || "Treino do dia",
    exercises: i.workout.exercises.length,
    sets: p.sets.length,
    minutes,
    volumeKg: Math.round(volume),
    kcal: i.workout.estimatedCalories > 0 ? i.workout.estimatedCalories : null,
    dateISO: p.performedOn,
    clinicName: i.clinicName ?? null,
  };
}

export function saveWorkoutShare(d: WorkoutShareData): void {
  try { sessionStorage.setItem(KEY, JSON.stringify(d)); } catch { /* sem armazenamento: o estado da rota basta */ }
}
export function loadWorkoutShare(): WorkoutShareData | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as WorkoutShareData;
    return d && typeof d.title === "string" && typeof d.sets === "number" ? d : null;
  } catch { return null; }
}

const nf = (n: number) => n.toLocaleString("pt-BR");
export function dateLabel(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return "";
  return new Date(y, m - 1, d).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
}

/** Números do cartão, na ordem em que aparecem (só o que existe de verdade). */
export function workoutStats(d: WorkoutShareData): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [];
  if (d.minutes) out.push({ value: String(d.minutes), label: d.minutes === 1 ? "minuto" : "minutos" });
  out.push({ value: String(d.sets), label: d.sets === 1 ? "série" : "séries" });
  if (d.volumeKg > 0) out.push({ value: nf(d.volumeKg), label: "kg de volume" });
  else if (d.kcal) out.push({ value: `~${nf(d.kcal)}`, label: "kcal" });
  return out;
}

/** Texto curto do mural: só o treino, sem telefone, e-mail nem link, dentro dos 500 caracteres. */
export function muralTextForWorkout(d: WorkoutShareData): string {
  const parts = [d.minutes ? `${d.minutes} min` : null, `${d.sets} ${d.sets === 1 ? "série" : "séries"}`, d.volumeKg > 0 ? `${nf(d.volumeKg)} kg de volume` : null].filter(Boolean);
  const title = d.title.replace(/https?:\/\/\S+|www\.\S+|\S+@\S+/gi, "").trim().slice(0, 120);
  return `Treino concluído: ${title}. ${parts.join(" · ")}. Mais um passo na minha evolução!`.slice(0, MURAL_MAX_CHARS);
}

export function drawWorkoutShare(d: WorkoutShareData, format: WorkoutShareFormat): Promise<Blob | null> {
  const { w: W, h: H } = SHARE_SIZES[format];
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  const story = format === "story";
  const cx = W / 2;
  const top = story ? 220 : 110;

  ctx.fillStyle = "#121214"; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W * 0.3, H * 0.2, 0, W * 0.3, H * 0.2, W * 0.9);
  g.addColorStop(0, "rgba(255,106,26,0.22)"); g.addColorStop(1, "rgba(255,106,26,0)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#FF6A1A"; ctx.fillRect(0, 0, W, 12);
  ctx.textBaseline = "top"; ctx.textAlign = "center";

  ctx.fillStyle = "#FF6A1A"; ctx.font = "600 30px sans-serif";
  ctx.fillText("ACOMPANHAMENTO PROFISSIONAL", cx, top);
  if (d.clinicName) { ctx.fillStyle = "#FFFFFF"; ctx.font = "700 44px sans-serif"; ctx.fillText(d.clinicName.slice(0, 40), cx, top + 56); }

  const y0 = story ? 640 : 330;
  ctx.fillStyle = "#FFFFFF"; ctx.font = `700 ${story ? 110 : 96}px sans-serif`; ctx.fillText("Treino concluído", cx, y0);
  ctx.fillStyle = "#9A9AA3"; ctx.font = "400 46px sans-serif";
  wrapLines(d.title, W - 200, (t) => ctx.measureText(t).width).slice(0, 2).forEach((line, i) => ctx.fillText(line, cx, y0 + 150 + i * 62));

  const stats = workoutStats(d);
  const gap = W / stats.length;
  const sy = y0 + (story ? 400 : 330);
  stats.forEach((st, i) => {
    const x = gap * i + gap / 2;
    ctx.fillStyle = "#FF6A1A"; ctx.font = "700 100px sans-serif"; ctx.fillText(st.value, x, sy);
    ctx.fillStyle = "#9A9AA3"; ctx.font = "400 38px sans-serif"; ctx.fillText(st.label, x, sy + 120);
  });

  ctx.fillStyle = "#9A9AA3"; ctx.font = "400 36px sans-serif"; ctx.fillText(dateLabel(d.dateISO), cx, H - (story ? 260 : 150));
  ctx.fillStyle = "#6B6B73"; ctx.font = "600 30px sans-serif"; ctx.fillText("via VERTEXA", cx, H - (story ? 200 : 95));

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}

export const workoutShareFilename = (d: WorkoutShareData, f: WorkoutShareFormat) => `treino-${d.dateISO}-${f}.png`;
