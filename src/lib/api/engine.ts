import { supabase } from "@/lib/supabase";
import { getMyPatientId } from "./patient";
import type { AdherenceAreaRow, CurrentWeight } from "@/lib/engine";

const num = (v: unknown): number | null => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

export async function getCurrentWeight(): Promise<CurrentWeight> {
  const patientId = await getMyPatientId();
  if (!patientId) return { kg: null, startKg: null };
  const { data, error } = await supabase.rpc("patient_current_weights", { p_ids: [patientId] });
  if (error) throw error;
  const row = (data as Array<{ weight_kg: unknown; start_kg: unknown }> | null)?.[0];
  return { kg: num(row?.weight_kg), startKg: num(row?.start_kg) };
}

/** Previsto x feito por área nos últimos `days` dias (hoje incluído). Mesmo período e função do painel. */
export async function getMyAdherence(days: number, now = new Date()): Promise<AdherenceAreaRow[]> {
  const patientId = await getMyPatientId();
  if (!patientId) return [];
  const day = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const { data, error } = await supabase.rpc("patient_adherence", { p_patient: patientId, p_from: day(new Date(now.getTime() - (days - 1) * 86_400_000)), p_to: day(now) });
  if (error) throw error;
  return (data ?? []) as AdherenceAreaRow[];
}
