// Registro do treino feito (Quadro #3118): carga e repetições FEITAS por série, séries extras, ajuste do descanso e nota
// do paciente por exercício. Funções puras; a tela só liga os botões a elas e a API grava no servidor.
import type { Exercise, ExerciseSet, Workout } from "@/data/workoutData";

/** Valores digitados da série (texto, como o paciente escreve: "22,5"). */
export interface SetEntry {
  weight: string;
  reps: string;
}
export type SetLogs = Record<string, SetEntry[]>;
export type RestAdjust = Record<string, number>;
export type ExerciseNotes = Record<string, string>;

export const MAX_SETS_PER_EXERCISE = 30;
export const MAX_SETS_PER_SESSION = 300;
export const MAX_NOTE_LENGTH = 1000;
export const REST_STEP_SECONDS = 15;
export const MAX_REST_SECONDS = 600;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: unknown): s is string => typeof s === "string" && UUID_RE.test(s);

/** Identificador da sessão, gerado no início: o servidor usa para não gravar o mesmo treino duas vezes. */
export function newClientId(): string {
  const c = typeof globalThis !== "undefined" ? (globalThis.crypto as Crypto | undefined) : undefined;
  if (c?.randomUUID) return c.randomUUID();
  const b = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** 22.5 -> "22,5"; 20 -> "20". */
export function formatWeight(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "0";
  return String(Math.round(n * 100) / 100).replace(".", ",");
}

/** Carga digitada ("22,5" ou "22.5"; 0 = peso do corpo) ou null se não for número válido. */
export function parseWeight(text: string): number | null {
  const t = String(text ?? "").trim().replace(",", ".");
  if (!/^\d{1,4}(\.\d{0,2})?$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) && n <= 9999.99 ? n : null;
}

/** Repetições digitadas (0 a 200) ou null. */
export function parseReps(text: string): number | null {
  const t = String(text ?? "").trim();
  if (!/^\d{1,3}$/.test(t)) return null;
  const n = Number(t);
  return n <= 200 ? n : null;
}

/** Erro simples para o paciente, ou null se a série pode ser marcada. */
export function entryError(e: SetEntry | undefined): string | null {
  if (!e) return "Confira a carga e as repetições.";
  if (parseWeight(e.weight) === null) return "Confira a carga: use só números, por exemplo 22,5. Use 0 para o peso do corpo.";
  if (parseReps(e.reps) === null) return "Confira as repetições: um número de 0 a 200.";
  return null;
}

const fromSet = (s: ExerciseSet): SetEntry => ({ weight: formatWeight(s.weight), reps: String(s.reps) });

/** O que o profissional prescreveu para a série `i` (série extra repete a última prescrita). */
export function prescribedEntry(ex: Exercise, i: number): SetEntry {
  const s = ex.sets[i] ?? ex.sets[ex.sets.length - 1];
  return s ? fromSet(s) : { weight: "0", reps: "10" };
}

export const prescribedEntries = (ex: Exercise): SetEntry[] => ex.sets.map(fromSet);

const cleanEntry = (e: unknown): SetEntry | null => {
  if (!e || typeof e !== "object") return null;
  const { weight, reps } = e as Record<string, unknown>;
  if (typeof weight !== "string" || typeof reps !== "string") return null;
  return { weight: weight.slice(0, 8), reps: reps.slice(0, 4) };
};

/** Valores por série ajustados ao treino como ele está agora: o que foi digitado fica; série nova do plano entra com o prescrito; extras ficam. */
export function alignSetLogs(workout: Workout, saved: SetLogs | undefined): SetLogs {
  const out: SetLogs = {};
  workout.exercises.forEach((ex) => {
    const prev = Array.isArray(saved?.[ex.id]) ? saved![ex.id] : [];
    const len = Math.min(MAX_SETS_PER_EXERCISE, Math.max(ex.sets.length, prev.length));
    out[ex.id] = Array.from({ length: len }, (_, i) => cleanEntry(prev[i]) ?? prescribedEntry(ex, i));
  });
  return out;
}

/** Quantas séries o exercício tem hoje: as do plano mais as extras do paciente. */
export const setCountOf = (ex: Exercise, logs: SetLogs): number => Math.max(ex.sets.length, logs[ex.id]?.length ?? 0);

/** Série extra copiando a última (carga e repetições). Não mexe no plano do profissional. */
export function addExtraSet(entries: SetEntry[], ex: Exercise): SetEntry[] {
  if (entries.length >= MAX_SETS_PER_EXERCISE) return entries;
  const last = entries[entries.length - 1] ?? prescribedEntry(ex, ex.sets.length - 1);
  return [...entries, { ...last }];
}

/** "Já fiz este exercício": séries que faltam voltam ao prescrito; as já marcadas guardam o que o paciente fez. */
export function fillRemainingWithPrescribed(entries: SetEntry[], done: boolean[], ex: Exercise): SetEntry[] {
  return entries.map((e, i) => (done[i] === true ? e : prescribedEntry(ex, i)));
}

/** Descanso do exercício na sessão: o do plano mais o ajuste do paciente, entre 0 e 10 min. */
export function effectiveRest(ex: Exercise, adjust: RestAdjust): number {
  return Math.min(MAX_REST_SECONDS, Math.max(0, Math.round((ex.restSeconds || 0) + (adjust[ex.id] || 0))));
}

/** Soma `delta` ao ajuste do exercício sem passar de 0..10 min no descanso resultante. */
export function adjustRest(adjust: RestAdjust, ex: Exercise, delta: number): RestAdjust {
  const target = Math.min(MAX_REST_SECONDS, Math.max(0, (ex.restSeconds || 0) + (adjust[ex.id] || 0) + delta));
  return { ...adjust, [ex.id]: target - (ex.restSeconds || 0) };
}

export const trimNote = (s: string): string => s.slice(0, MAX_NOTE_LENGTH);

/** Data local em aaaa-mm-dd, no fuso de Brasília (a mesma regra do servidor). */
export function localDay(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export interface RecordSetPayload {
  workoutExerciseId: string | null;
  exerciseName: string;
  setIndex: number;
  weightKg: number;
  repsDone: number;
  restSeconds: number | null;
}
export interface RecordNotePayload {
  workoutExerciseId: string | null;
  exerciseName: string;
  note: string;
}
export interface WorkoutRecordPayload {
  clientId: string;
  workoutId: string;
  workoutName: string;
  performedOn: string;
  startedAt: string | null;
  completedAt: string;
  sets: RecordSetPayload[];
  notes: RecordNotePayload[];
}

export interface RecordInput {
  workout: Workout;
  completedSets: Record<string, boolean[]>;
  setLogs: SetLogs;
  notes: ExerciseNotes;
  restAdjust: RestAdjust;
  clientId: string;
  startedAtMs: number;
  now?: Date;
}

/** Monta o que vai ao servidor: só as séries FEITAS (carga e repetições digitadas), as notas e o descanso usado. */
export function buildRecordPayload(i: RecordInput): WorkoutRecordPayload {
  const now = i.now ?? new Date();
  const sets: RecordSetPayload[] = [];
  const notes: RecordNotePayload[] = [];
  for (const ex of i.workout.exercises) {
    const done = i.completedSets[ex.id] ?? [];
    const entries = i.setLogs[ex.id] ?? prescribedEntries(ex);
    const rest = effectiveRest(ex, i.restAdjust);
    for (let s = 0; s < Math.min(done.length, MAX_SETS_PER_EXERCISE); s++) {
      if (done[s] !== true || sets.length >= MAX_SETS_PER_SESSION) continue;
      const e = entries[s] ?? prescribedEntry(ex, s);
      // Valor que não passou na conferência (não deveria chegar aqui) cai no prescrito, nunca em zero inventado.
      const p = prescribedEntry(ex, s);
      sets.push({
        workoutExerciseId: isUuid(ex.id) ? ex.id : null,
        exerciseName: ex.name.slice(0, 120),
        setIndex: s + 1,
        weightKg: parseWeight(e.weight) ?? parseWeight(p.weight) ?? 0,
        repsDone: parseReps(e.reps) ?? parseReps(p.reps) ?? 0,
        restSeconds: rest,
      });
    }
    const note = (i.notes[ex.id] ?? "").trim();
    if (note) notes.push({ workoutExerciseId: isUuid(ex.id) ? ex.id : null, exerciseName: ex.name.slice(0, 120), note: trimNote(note) });
  }
  return {
    clientId: i.clientId,
    workoutId: i.workout.id,
    workoutName: [i.workout.letter ? `Treino ${i.workout.letter}` : "", i.workout.name].filter(Boolean).join(" · ").slice(0, 120),
    performedOn: localDay(now),
    startedAt: i.startedAtMs > 0 ? new Date(i.startedAtMs).toISOString() : null,
    completedAt: now.toISOString(),
    sets,
    notes,
  };
}

/** Erro que não adianta repetir (dado recusado pelo servidor); o resto (rede, servidor fora) tenta de novo. */
export function isPermanentError(err: unknown): boolean {
  const code = (err as { code?: unknown } | null)?.code;
  return typeof code === "string" && /^(22|23|42|P0)/.test(code);
}

export const RETRY_DELAYS_MS = [1000, 3000, 8000];

/** Envia com novas tentativas se a rede falhar. O client_id garante que repetir não duplica o treino. */
export async function sendWithRetry<T>(
  send: () => Promise<T>,
  opts: { delaysMs?: number[]; sleep?: (ms: number) => Promise<void> } = {},
): Promise<T> {
  const delays = opts.delaysMs ?? RETRY_DELAYS_MS;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  let last: unknown;
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      return await send();
    } catch (err) {
      last = err;
      if (isPermanentError(err) || attempt === delays.length) break;
      await sleep(delays[attempt]);
    }
  }
  throw last;
}
