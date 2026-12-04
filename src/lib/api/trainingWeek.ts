import { supabase } from "@/lib/supabase";
import type { TrainingWeek } from "@/lib/trainingWeek";
import type { MuscleMap, MusclePeriod } from "@/lib/muscleVolume";

/** Semana de treinamento da PRÓPRIA paciente (segunda a domingo, BRT), uma chamada por semana. O servidor decide a paciente pelo login. null = semana atual. */
export async function getMyTrainingWeek(weekStart: string | null): Promise<TrainingWeek> {
  const { data, error } = await supabase.rpc("my_training_week", { p_week_start: weekStart });
  if (error) throw error;
  return data as TrainingWeek;
}

/** Mapa muscular da PRÓPRIA paciente (séries por músculo no período + o período anterior + mobilidade por região), uma chamada. O servidor decide a paciente pelo login. */
export async function getMyMuscleMap(period: MusclePeriod): Promise<MuscleMap> {
  const { data, error } = await supabase.rpc("my_muscle_map", { p_period: period });
  if (error) throw error;
  return data as MuscleMap;
}
