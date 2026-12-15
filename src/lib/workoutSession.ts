// Treino em andamento guardado no aparelho (Quadro #2573): ao sair do app, trocar de aba do
// app ou atualizar a página, o paciente volta ao mesmo treino, exercício e série, com as séries
// já marcadas. Fica só neste aparelho (localStorage), por paciente, e vence em 12 h para um
// treino largado ontem não reaparecer hoje.
//
// Versão 2 (Quadro #3118/#3119): além do ponto, guarda a carga e as repetições FEITAS por série, séries extras,
// ajuste do descanso, notas do paciente e o client_id da sessão. O mesmo objeto também vai ao servidor
// (workout_progress_save) para retomar em outro aparelho; a versão 1 antiga é migrada sem perder o treino.
import type { Workout } from "@/data/workoutData";
import { alignSetLogs, MAX_NOTE_LENGTH, newClientId, setCountOf, type ExerciseNotes, type RestAdjust, type SetLogs } from "@/lib/workoutRecord";

export type SavedScreen = "list" | "detail" | "warmup" | "warmup-done" | "execution";

export interface WorkoutSession {
  v: 2;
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
  /** Carga e repetições digitadas por série (inclui as séries extras). */
  setLogs: SetLogs;
  /** Segundos somados (ou tirados) ao descanso do exercício nesta sessão. */
  restAdjust: RestAdjust;
  /** Nota do paciente por exercício. */
  notes: ExerciseNotes;
  /** Identifica esta sessão no servidor (grava uma vez só, mesmo repetindo o envio). */
  clientId: string;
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

const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/** Lê uma sessão guardada (aparelho ou servidor) na versão 1 ou 2 e devolve a 2; null se não for sessão. */
export function migrateSession(raw: unknown): WorkoutSession | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if ((r.v !== 1 && r.v !== 2) || !isNum(r.savedAt)) return null;
  const rec = (x: unknown): Record<string, unknown> => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
  const notes: ExerciseNotes = {};
  for (const [k, v] of Object.entries(rec(r.notes))) if (typeof v === "string" && v.trim()) notes[k] = v.slice(0, MAX_NOTE_LENGTH);
  const restAdjust: RestAdjust = {};
  for (const [k, v] of Object.entries(rec(r.restAdjust))) if (isNum(v)) restAdjust[k] = v;
  const s = r as unknown as WorkoutSession;
  return {
    ...s,
    v: 2,
    completedSets: rec(r.completedSets) as Record<string, boolean[]>,
    setLogs: rec(r.setLogs) as SetLogs,
    restAdjust,
    notes,
    clientId: typeof r.clientId === "string" && r.clientId ? r.clientId : newClientId(),
  };
}

/** A sessão mais recente (por savedAt); empate fica com a deste aparelho. */
export function pickLatestSession(local: WorkoutSession | null, remote: WorkoutSession | null): WorkoutSession | null {
  if (!local) return remote;
  if (!remote) return local;
  return remote.savedAt > local.savedAt ? remote : local;
}

/** Sessão aceita só dentro de 12 h e sem data no futuro. */
export function isFresh(s: WorkoutSession, now = Date.now()): boolean {
  return now - s.savedAt <= SESSION_MAX_AGE_MS && s.savedAt <= now + 60_000;
}

export function loadSession(userId: string | null | undefined, now = Date.now()): WorkoutSession | null {
  const st = storage();
  if (!st) return null;
  try {
    const raw = st.getItem(sessionKey(userId));
    if (!raw) return null;
    const s = migrateSession(JSON.parse(raw));
    if (!s) return null;
    if (!isFresh(s, now)) {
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

/** Séries marcadas, ajustadas ao treino como ele está agora (exercício tirado some; série nova entra desmarcada). Séries extras contam. */
export function alignCompletedSets(workout: Workout, saved: Record<string, boolean[]> | undefined, logs: SetLogs = {}): Record<string, boolean[]> {
  const out: Record<string, boolean[]> = {};
  workout.exercises.forEach((ex) => {
    const prev = Array.isArray(saved?.[ex.id]) ? saved![ex.id] : [];
    out[ex.id] = Array.from({ length: setCountOf(ex, logs) }, (_, i) => prev[i] === true);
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
  let setLogs: SetLogs = {};
  if (active) {
    exerciseIndex = Math.min(Math.max(0, Math.trunc(s.exerciseIndex) || 0), active.exercises.length - 1);
    setLogs = alignSetLogs(active, s.setLogs);
    const lastSet = Math.max(0, setCountOf(active.exercises[exerciseIndex], setLogs) - 1);
    setIndex = Math.min(Math.max(0, Math.trunc(s.setIndex) || 0), lastSet);
    completedSets = alignCompletedSets(active, s.completedSets, setLogs);
  }
  // Notas e descanso só dos exercícios que ainda existem no treino.
  const notes: ExerciseNotes = {};
  const restAdjust: RestAdjust = {};
  active?.exercises.forEach((ex) => {
    if (s.notes?.[ex.id]) notes[ex.id] = s.notes[ex.id];
    if (typeof s.restAdjust?.[ex.id] === "number") restAdjust[ex.id] = s.restAdjust[ex.id];
  });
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
      setLogs,
      notes,
      restAdjust,
      clientId: s.clientId || newClientId(),
      workoutStartTime: active ? s.workoutStartTime || 0 : 0,
      warmupIndex: Math.max(0, Math.trunc(s.warmupIndex) || 0),
      restEndsAt: screen === "execution" ? s.restEndsAt ?? null : null,
    },
  };
}
