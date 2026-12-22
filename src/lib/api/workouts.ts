import { supabase } from "@/lib/supabase";
import { getMyPatientId } from "./patient";
import { registerWorkoutMuscles } from "@/lib/muscleMap";
import { workoutSchedule, type Workout, type ExerciseSet, type PlanBlock } from "@/data/workoutData";
import { blockSummary, isBlockKind, weeklyText, type RawBlock } from "@/lib/planBlocks";
import { estimateKcal, workoutMinutes } from "@/lib/workoutStats";
import { tidyDayName } from "@/lib/dayName";
import { setPlanText, type RawSetEntry } from "@/lib/setPlan";
import { getExerciseLibraryMediaIndex, normalizeExerciseName } from "./exerciseLibrary";

// GIF fallback: the real seed has gif_url = null. Reuse the mock exercise GIFs by name
// (the seed exercise names match the mock) until the web fills gif_url. PROVISIONAL.
const GIF_BY_NAME = new Map<string, string>();
for (const w of workoutSchedule) {
  for (const ex of w.exercises) GIF_BY_NAME.set(ex.name.trim().toLowerCase(), ex.gifUrl);
}
/** Ordem: GIF gravado no exercício > Biblioteca de exercícios (nome/apelido) > GIF antigo empacotado. */
export function gifForName(name: string, gifUrl: string | null, library?: Map<string, string>): string {
  if (gifUrl) return gifUrl;
  const fromLibrary = library?.get(normalizeExerciseName(name));
  if (fromLibrary) return fromLibrary;
  return GIF_BY_NAME.get(name.trim().toLowerCase()) ?? "";
}

const DOW: Record<number, string> = { 0: "Dom", 1: "Seg", 2: "Ter", 3: "Qua", 4: "Qui", 5: "Sex", 6: "Sáb" };

interface RawExercise extends RawBlock {
  id: string;
  name: string;
  muscle_groups: string[] | null;
  sets: number | null;
  reps: number | null;
  load_kg: number | string | null;
  rest_seconds: number | null;
  gif_url: string | null;
  notes: string | null;
  order_index: number | null;
  set_plan?: RawSetEntry[] | null;
  rir?: string | null;
}
interface WeekBlockRow extends RawBlock { name: string; times_per_week?: number | null; notes?: string | null }
interface RawWorkout {
  id: string;
  letter: string | null;
  name: string;
  primary_muscle_group: string | null;
  day_index: number | null;
  estimated_minutes: number | null;
  workout_exercises: RawExercise[] | null;
}

function toNum(v: number | string | null): number {
  if (v === null || v === undefined) return 0;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Real workout plan for the current patient, adapted to the WorkoutGuide `Workout` shape
 * so the rich UI keeps working. Also registers each workout's real muscle tokens (PT) so the
 * 4c-2 recovery loop resolves the REAL workout id (see muscleMap.registerWorkoutMuscles).
 * Returns [] when there is no plan, so the screen can fall back to the mock.
 */
export async function getMyWorkoutPlan(): Promise<Workout[]> {
  const patientId = await getMyPatientId();
  if (!patientId) return [];

  // Quadro #2660: o plano traz aquecimento, cardio e mobilidade (colunas novas). Banco sem a migração: lê como antes.
  const planQuery = (cols: string) =>
    supabase.from("workout_plans").select(cols).eq("patient_id", patientId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  // Quadro #3428: observação geral do treino e dias dos blocos (colunas novas). Banco sem a migração: lê como antes.
  let planRes = await planQuery("id, week_blocks, notes");
  if (planRes.error) planRes = await planQuery("id, week_blocks");
  if (planRes.error) planRes = await planQuery("id");
  const { data: planRow, error: planError } = planRes;
  if (planError) throw planError;
  const plan = planRow as unknown as { id: string; week_blocks?: WeekBlockRow[] | null; notes?: string | null } | null;
  if (!plan) return [];

  const libraryPromise = getExerciseLibraryMediaIndex();
  const BASE_COLS = "id, name, muscle_groups, sets, reps, load_kg, rest_seconds, gif_url, notes, order_index";
  const workoutsQuery = (exCols: string) =>
    supabase
      .from("workouts")
      .select(`id, letter, name, primary_muscle_group, day_index, estimated_minutes, workout_exercises(${exCols})`)
      .eq("workout_plan_id", plan.id)
      .order("day_index", { ascending: true });
  const BLOCK_COLS = `${BASE_COLS}, kind, duration_seconds, distance_m, intensity, hr_min, hr_max, mobility_region`;
  // Quadro #2694: séries por tipo e RIR (colunas novas). Banco sem a migração: lê como antes.
  let res = await workoutsQuery(`${BLOCK_COLS}, set_plan, rir, days`);
  if (res.error) res = await workoutsQuery(`${BLOCK_COLS}, set_plan, rir`);
  if (res.error) res = await workoutsQuery(BLOCK_COLS);
  if (res.error) res = await workoutsQuery(BASE_COLS);
  const { data, error } = res;
  if (error) throw error;

  const rows = (data ?? []) as unknown as RawWorkout[];
  const library = await libraryPromise;

  const weekBlocks: PlanBlock[] = (plan.week_blocks ?? []).filter((b) => isBlockKind(b.kind) && b.name).map((b, i) => ({
    id: `week-${i}`, kind: b.kind as PlanBlock["kind"], name: b.name, frequency: weeklyText(b.times_per_week),
    summary: blockSummary(b), notes: b.notes?.trim() || undefined,
  }));

  // Quadro #2693: treino sem nenhum exercício cadastrado nunca aparece (nem lista, nem aba do dia, nem executar). O banco já barra salvar assim;
  // isto cobre planos antigos. Dia só de aquecimento/cardio/mobilidade continua (tem o que mostrar).
  return rows.filter((w) => (w.workout_exercises ?? []).length > 0).map((w) => {
    const ordered = [...(w.workout_exercises ?? [])].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
    // aquecimento, cardio e mobilidade não viram série a série: ficam como orientação do dia
    const blocks: PlanBlock[] = ordered.filter((ex) => isBlockKind(ex.kind)).map((ex) => ({
      id: ex.id, kind: ex.kind as PlanBlock["kind"], name: ex.name, summary: blockSummary(ex), notes: ex.notes?.trim() || undefined,
      gifUrl: gifForName(ex.name, ex.gif_url, library) || undefined,
    }));
    const exercises = ordered
      .filter((ex) => !isBlockKind(ex.kind))
      .map((ex) => {
        const count = Math.max(1, ex.sets ?? 1);
        const sets: ExerciseSet[] = Array.from({ length: count }, () => ({
          reps: ex.reps ?? 0,
          weight: toNum(ex.load_kg),
          completed: false,
        }));
        return {
          id: ex.id,
          name: ex.name,
          muscleGroups: ex.muscle_groups ?? [],
          sets,
          restSeconds: ex.rest_seconds ?? 60,
          gifUrl: gifForName(ex.name, ex.gif_url, library),
          notes: ex.notes ?? undefined,
          ...(setPlanText(ex.set_plan) ? { setPlan: setPlanText(ex.set_plan) } : {}),
          ...(ex.rir?.trim() ? { rir: ex.rir.trim() } : {}),
        };
      });

    // Register the REAL workout id -> its PT muscle tokens for the recovery loop.
    const ptTokens = exercises.flatMap((e) => e.muscleGroups);
    registerWorkoutMuscles(w.id, ptTokens);

    const minutes = workoutMinutes(w.estimated_minutes, exercises); // cadastro ou estimativa pelas séries; nunca 0 com exercício
    return {
      id: w.id,
      letter: w.letter ?? "",
      name: tidyDayName(w.name) || w.name,
      muscleGroup: w.primary_muscle_group ?? "",
      dayOfWeek: DOW[w.day_index ?? -1] ?? "",
      dayIndex: w.day_index ?? 0,
      exercises,
      estimatedMinutes: minutes,
      estimatedCalories: estimateKcal(minutes), // derivado (o cadastro não tem calorias)
      completed: false,
      ...(blocks.length > 0 ? { blocks } : {}),
      ...(weekBlocks.length > 0 ? { weekBlocks } : {}),
      ...(plan.notes?.trim() ? { planNotes: plan.notes.trim() } : {}),
    } as Workout;
  });
}