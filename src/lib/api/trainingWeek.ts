import { supabase } from "@/lib/supabase";
import type { TrainingWeek } from "@/lib/trainingWeek";

/** Semana de treinamento da PRÓPRIA paciente (segunda a domingo, BRT), uma chamada por semana. O servidor decide a paciente pelo login. null = semana atual. */
export async function getMyTrainingWeek(weekStart: string | null): Promise<TrainingWeek> {
  const { data, error } = await supabase.rpc("my_training_week", { p_week_start: weekStart });
  if (error) throw error;
  return data as TrainingWeek;
}
