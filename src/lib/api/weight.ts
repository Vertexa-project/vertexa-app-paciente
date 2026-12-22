import { supabase } from "@/lib/supabase";
import { getMyPatientId } from "./patient";

// Uma linha de peso auto-reportado pelo paciente (app). Espelha as colunas canônicas de
// weight_logs (CONTRATO_INTEGRACAO.md — NÃO renomear weight_kg/measured_at).
export interface WeightLogRow {
  id: string;
  patient_id: string;
  weight_kg: number;
  measured_at: string;
  source: string;
  created_at: string;
  review_status?: "ok" | "pending" | "approved" | "rejected";
}

export interface LogWeightInput {
  weightKg: number;
  /** true = variação >2 kg/dia confirmada pelo paciente: fica 'pending' até a equipe decidir (fora da curva e do VRI). */
  suspect?: boolean;
  measuredAt?: string; // default: agora (coluna default now())
}

/**
 * Persiste o VALOR do peso em weight_logs com source='app' (CONTRATO #16 / Spine de dados).
 * patient_id é resolvido para patients.id. A web LÊ daqui (gráfico, ponto laranja = app).
 * activity_events(type='weight_logged') permanece apenas como MARCADOR de Timeline.
 */
export async function logWeight({ weightKg, measuredAt, suspect }: LogWeightInput): Promise<WeightLogRow> {
  const patientId = await getMyPatientId();
  if (!patientId) throw new Error("Paciente não resolvido (patient_id ausente)");

  const row: Record<string, unknown> = {
    patient_id: patientId,
    weight_kg: weightKg,
    source: "app",
  };
  if (suspect) row.review_status = "pending";
  if (measuredAt) row.measured_at = measuredAt;

  const { data, error } = await supabase
    .from("weight_logs")
    .insert(row)
    .select("*")
    .single();
  if (error) throw error;
  return data as WeightLogRow;
}

/**
 * Pesos auto-reportados mais recentes (app), em ordem decrescente por measured_at.
 * Usado no "Histórico recente" da tela de Registros (substitui o array hardcoded).
 */
export async function getRecentWeightLogs(limit = 6): Promise<WeightLogRow[]> {
  const patientId = await getMyPatientId();
  if (!patientId) return [];

  const { data, error } = await supabase
    .from("weight_logs")
    .select("*")
    .eq("patient_id", patientId)
    .in("review_status", ["ok", "approved"]) // pendente/recusado não entra na curva nem na referência
    .order("measured_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as WeightLogRow[];
}

/**
 * Série do gráfico "Evolução do peso": a MESMA de patient_current_weights (peso atual): pesagens do app
 * validadas + peso das avaliações (bioimpedância/consulta). Mais recentes primeiro.
 */
export async function getWeightSeries(limit = 60): Promise<WeightLogRow[]> {
  const patientId = await getMyPatientId();
  if (!patientId) return [];
  const [logs, assessed] = await Promise.all([
    getRecentWeightLogs(limit),
    supabase
      .from("body_assessments")
      .select("id, weight, assessed_at")
      .eq("patient_id", patientId)
      .gte("weight", 20)
      .lte("weight", 400)
      .not("assessed_at", "is", null)
      .order("assessed_at", { ascending: false })
      .limit(limit),
  ]);
  if (assessed.error) throw assessed.error;
  const fromAssessment = ((assessed.data ?? []) as { id: string; weight: number | string; assessed_at: string }[]).map((a) => ({
    // Ordem igual à do banco (data da avaliação à 0h UTC); para exibir, meio-dia, senão a data volta um dia no Brasil.
    at: Date.parse(`${a.assessed_at.slice(0, 10)}T00:00:00Z`),
    row: {
      id: a.id,
      patient_id: patientId,
      weight_kg: Number(a.weight),
      measured_at: `${a.assessed_at.slice(0, 10)}T12:00:00-03:00`,
      source: "assessment",
      created_at: a.assessed_at,
    } satisfies WeightLogRow,
  }));
  return [...logs.map((row) => ({ at: Date.parse(row.measured_at), row })), ...fromAssessment]
    .sort((a, b) => b.at - a.at)
    .slice(0, limit)
    .map((x) => ({ ...x.row, weight_kg: Number(x.row.weight_kg) }));
}

/** Pesos confirmados com variação suspeita: "em análise" pela equipe ou "não aceitos" (mais recentes primeiro). */
export async function getWeightsInReview(limit = 5): Promise<WeightLogRow[]> {
  const patientId = await getMyPatientId();
  if (!patientId) return [];
  const { data, error } = await supabase
    .from("weight_logs")
    .select("*")
    .eq("patient_id", patientId)
    .in("review_status", ["pending", "rejected"])
    .order("measured_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as WeightLogRow[];
}
