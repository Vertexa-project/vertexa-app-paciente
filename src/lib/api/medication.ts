import { supabase } from "@/lib/supabase";
import type { MedToday, MyMedications } from "@/lib/medication";

/** Cartão da aplicação no Início. `enabled: false` quando a clínica não ligou o lembrete. */
export async function getMedToday(): Promise<MedToday> {
  const { data, error } = await supabase.rpc("med_patient_today");
  if (error) throw error;
  return (data ?? { enabled: false }) as MedToday;
}

/** "Informar que apliquei": grava um RELATO na aplicação devida. A equipe confere; só ela marca como realizada. `id` é a aplicação (opcional). */
export async function confirmMedApplication(applicationId?: string): Promise<void> {
  const { error } = await supabase.rpc("med_patient_confirm", { p_treatment: applicationId ?? null });
  if (error) throw error;
}

/** Meus medicamentos: lista (prescrição da equipe), próximas aplicações, o que o paciente contou e as últimas aplicações feitas. Só o do próprio paciente. */
export async function getMyMedications(): Promise<MyMedications> {
  const { data, error } = await supabase.rpc("my_medications");
  if (error) throw error;
  return (data ?? { enabled: false, items: [], reports: [], upcoming: [], recent: [] }) as MyMedications;
}

/** O paciente conta um medicamento que usa (relato; a equipe concilia). Dose e unidade só se ele souber: nada é inferido. */
export async function reportMedication(i: { name: string; kind: "medication" | "supplement"; dose: number | null; unit: string | null; frequency: string | null }): Promise<void> {
  const { error } = await supabase.rpc("my_report_medication", { p_name: i.name, p_kind: i.kind, p_dose: i.dose, p_unit: i.unit, p_route: null, p_frequency: i.frequency, p_note: null });
  if (error) throw error;
}
