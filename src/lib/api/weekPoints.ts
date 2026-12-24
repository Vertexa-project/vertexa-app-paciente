import { supabase } from "@/lib/supabase";
import type { WeekPoints } from "@/lib/weekPoints";
import { getMyPatientId } from "./patient";

/** Card de pontos do próprio paciente. null = ainda sem cadastro de paciente. */
export async function getMyWeekPoints(): Promise<WeekPoints | null> {
  const patientId = await getMyPatientId();
  if (!patientId) return null;
  const { data, error } = await supabase.rpc("patient_week_points", { p_patient: patientId });
  if (error) throw error;
  return data as WeekPoints;
}
