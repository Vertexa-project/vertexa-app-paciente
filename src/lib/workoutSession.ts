// Treino em andamento guardado no aparelho (Quadro #2573): ao sair do app, trocar de aba do
// app ou atualizar a página, o paciente volta ao mesmo treino, exercício e série, com as séries
// já marcadas. Fica só neste aparelho (localStorage), por paciente, e vence em 12 h para um
// treino largado ontem não reaparecer hoje.
import type { Workout } from "@/data/workoutData";

export type SavedScreen = "list" | "detail" | "warmup" | "warmup-done" | "execution";

export interface WorkoutSession {
  v: 1;
  /** Treino com séries em andamento (null = nenhum começado). */
  workoutId: string | null;
  /** Treino aberto na tela (detalhe, preparação ou execução), ou null na lista. */
  viewWorkoutId: string | null;
  screen: SavedScreen;
  exerciseIndex: number;
  setIndex: number;
  completedSets: Record<string, boolean[]>;
  workoutStartTime: number;
  warmupIndex: number;
  warmupCompleted: boolean;
  /** Fim do descanso em andamento (ms), ou null. */
  restEndsAt: number | null;
  savedAt: number;
}

export const SESSION_MAX_AGE_MS = 12 * 60 * 60 * 1000;
const KEY_PREFIX = "vertexa.treino-em-andamento.";

export function sessionKey(userId: string | null | undefined): string {
  return KEY_PREFIX + (userId || "anon");
}

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadSession(userId: string | null | undefined, now = Date.now()): WorkoutSession | null {
  const st = storage();
  if (!st) return null;
  try {
    const raw = st.getItem(sessionKey(userId));
    if (!raw) return null;
    const s = JSON.parse(raw) as WorkoutSession;
    if (!s || s.v !== 1 || typeof s.savedAt !== "number") return null;
    if (now - s.savedAt > SESSION_MAX_AGE_MS || s.savedAt > now + 60_000) {
      st.removeItem(sessionKey(userId));
      return null;
    }
    return s;
  } catch {
    return null;
  }
}

export function saveSession(userId: string | null | undefined, s: WorkoutSession): void {
  const st = storage();
  if (!st) return;
  try {
    st.setItem(sessionKey(userId), JSON.stringify(s));
  } catch {
    // Aparelho sem espaço ou modo privado: o treino segue, só não fica guardado.
  }
}

export function clearSession(userId: string | null | undefined): void {
  const st = storage();
  if (!st) return;
  try {
    st.removeItem(sessionKey(userId));
  } catch {
    /* nada a fazer */
  }
}

/** Séries marcadas, ajustadas ao treino como ele está agora (exercício tirado some; série nova entra desmarcada). */
export function alignCompletedSets(workout: Workout, saved: Record<string, boolean[]> | undefined): Record<string, boolean[]> {
  const out: Record<string, boolean[]> = {};
  workout.exercises.forEach((ex) => {
    const prev = saved?.[ex.id] ?? [];
    out[ex.id] = ex.sets.map((_, i) => prev[i] === true);
  });
  return out;
}

export function countDone(completed: Record<string, boolean[]>): number {
  return Object.values(completed).reduce((n, arr) => n + arr.filter(Boolean).length, 0);
}

export interface RestoredSession {
  session: WorkoutSession;
  /** Treino com progresso, ainda existente no plano. */
  active: Workout | null;
  /** Treino a reabrir na tela, ainda existente no plano. */
  view: Workout | null;
}

/**
 * Sessão guardada validada contra o plano atual: treino que saiu do plano é esquecido, índices
 * ficam dentro do treino e as séries são alinhadas aos exercícios de hoje. Null = nada a retomar.
 */
export function restorableSession(s: WorkoutSession | null, schedule: Workout[]): RestoredSession | null {
  if (!s) return null;
  const find = (id: string | null) => (id ? schedule.find((w) => w.id === id && w.exercises.length > 0) ?? null : null);
  const active = find(s.workoutId);
  const view = find(s.viewWorkoutId);
  if (!active && !view) return null;
  let exerciseIndex = 0;
  let setIndex = 0;
  let completedSets: Record<string, boolean[]> = {};
  if (active) {
    exerciseIndex = Math.min(Math.max(0, Math.trunc(s.exerciseIndex) || 0), active.exercises.length - 1);
    const lastSet = Math.max(0, active.exercises[exerciseIndex].sets.length - 1);
    setIndex = Math.min(Math.max(0, Math.trunc(s.setIndex) || 0), lastSet);
    completedSets = alignCompletedSets(active, s.completedSets);
  }
  let screen: SavedScreen = view ? s.screen : "list";
  // Execução só volta se o treino aberto é o que tem progresso.
  if (screen === "execution" && (!active || !view || active.id !== view.id)) screen = view ? "detail" : "list";
  return {
    active,
    view,
    session: {
      ...s,
      workoutId: active?.id ?? null,
      viewWorkoutId: view?.id ?? null,
      screen,
      exerciseIndex,
      setIndex,
      completedSets,
      workoutStartTime: active ? s.workoutStartTime || 0 : 0,
      warmupIndex: Math.max(0, Math.trunc(s.warmupIndex) || 0),
      restEndsAt: screen === "execution" ? s.restEndsAt ?? null : null,
    },
  };
}
