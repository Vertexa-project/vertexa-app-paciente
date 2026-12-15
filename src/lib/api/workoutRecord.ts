import { supabase } from "@/lib/supabase";
import { isUuid, type WorkoutRecordPayload } from "@/lib/workoutRecord";

/** Grava o treino feito (carga e repetições por série, notas) numa transação; repetir com o mesmo clientId devolve a mesma sessão. */
export async function recordWorkoutSession(p: WorkoutRecordPayload): Promise<string> {
  const { data, error } = await supabase.rpc("record_workout_session", {
    p_workout: p.workoutId,
    p_workout_name: p.workoutName,
    p_performed_on: p.performedOn,
    p_started_at: p.startedAt,
    p_completed_at: p.completedAt,
    p_sets: p.sets.map((s) => ({
      workout_exercise_id: s.workoutExerciseId,
      exercise_name: s.exerciseName,
      set_index: s.setIndex,
      weight_kg: s.weightKg,
      reps_done: s.repsDone,
      rest_seconds: s.restSeconds,
    })),
    p_notes: p.notes.map((n) => ({ workout_exercise_id: n.workoutExerciseId, exercise_name: n.exerciseName, note: n.note })),
    p_client_id: p.clientId,
  });
  if (error) throw error;
  return data as unknown as string;
}

/** Ponto do treino em andamento guardado no servidor (null se não há ou tem mais de 12 h). */
export async function getWorkoutProgress(): Promise<{ workoutId: string | null; state: unknown; updatedAt: string } | null> {
  const { data, error } = await supabase.rpc("workout_progress_get");
  if (error) throw error;
  const d = data as { workout_id: string | null; state: unknown; updated_at: string } | null;
  return d ? { workoutId: d.workout_id, state: d.state, updatedAt: d.updated_at } : null;
}

/** Guarda o ponto do treino no servidor (1 por paciente) para retomar em outro aparelho. */
export async function saveWorkoutProgress(workoutId: string | null, state: unknown): Promise<void> {
  const { error } = await supabase.rpc("workout_progress_save", { p_workout: isUuid(workoutId) ? workoutId : null, p_state: state as never });
  if (error) throw error;
}

export async function clearWorkoutProgress(): Promise<void> {
  const { error } = await supabase.rpc("workout_progress_clear");
  if (error) throw error;
}
