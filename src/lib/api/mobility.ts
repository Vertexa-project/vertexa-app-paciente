import { supabase } from "@/lib/supabase";
import { exerciseMediaUrl } from "@/lib/api/exerciseLibrary";
import type { MobilityContext, MobilityWeek } from "@/lib/mobility";

export interface MobilityExerciseOption { id: string; name: string; regions: string[]; mediaUrl: string }
export interface LogMobilityInput {
  regions: string[]; durationMin: number; difficulty: number; exerciseIds: string[]; context: MobilityContext; workoutName?: string | null; clientKey: string;
}
export interface LogMobilityResult { id: string; duplicate: boolean; week: MobilityWeek }

/** O paciente registra a PRÓPRIA sessão (RPC SECURITY DEFINER; o servidor decide o paciente pelo login e não aceita outro). Idempotente por clientKey. */
export async function logMobilitySession(i: LogMobilityInput): Promise<LogMobilityResult> {
  const { data, error } = await supabase.rpc("log_mobility_session", {
    p_regions: i.regions, p_duration_min: i.durationMin, p_difficulty: i.difficulty, p_exercise_ids: i.exerciseIds,
    p_context: i.context, p_workout_name: i.workoutName ?? null, p_performed_on: null, p_client_key: i.clientKey,
  });
  if (error) throw error;
  return data as LogMobilityResult;
}

/** Semana atual (segunda a domingo): feito e meta. `goal` nulo = sem meta. */
export async function getMyMobilityWeek(): Promise<MobilityWeek> {
  const { data, error } = await supabase.rpc("my_mobility_week", { p_week_start: null });
  if (error) throw error;
  return data as MobilityWeek;
}

interface OptionRow { id: string; name: string; mobility_regions: string[] | null; media_webp: string | null }

/** Exercícios de mobilidade, equilíbrio e estabilidade da biblioteca (os únicos que a sessão aceita). Sem mídia: placeholder na tela. */
export async function listMobilityExercises(): Promise<MobilityExerciseOption[]> {
  const { data, error } = await supabase
    .from("exercise_library")
    .select("id, name, mobility_regions, media_webp")
    .in("modality", ["mobilidade", "equilibrio", "estabilidade"])
    .eq("active", true)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  return ((data ?? []) as OptionRow[]).map((r) => ({ id: r.id, name: r.name, regions: r.mobility_regions ?? [], mediaUrl: exerciseMediaUrl(base, r.media_webp) }));
}
