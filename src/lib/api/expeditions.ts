// Expedições (Quadro #2280, E1): leitura e escrita só por RPC SECURITY DEFINER; o servidor decide o dia cumprido e os metros.
import { supabase } from "@/lib/supabase";

export type ExpeditionKind = "temporada" | "sempre" | "clinica" | "coletiva";
export type ExpeditionMode = "solo" | "cordada" | "ambos";
export type ExpeditionStatus = "aberta" | "em_breve" | "encerrada";

export interface ExpeditionCatalogItem {
  id: string; slug: string; title: string; kind: ExpeditionKind; duration_days: number; goal_meters: number; mode: ExpeditionMode;
  window_start: string | null; window_end: string | null; season_label: string | null; description: string | null; cover_url: string | null;
  from_clinic: boolean; status: ExpeditionStatus; joined: boolean; climbing: number;
  /** quando a paciente chegou ao cume desta expedição (última vez) */
  completed_at?: string | null;
}
export interface CompletedExpedition {
  participant_id: string; expedition_id: string; slug: string; title: string; cover_url: string | null; mode: "solo" | "cordada";
  meters: number; goal_meters: number; finished_at: string;
}
export interface ActiveExpedition {
  participant_id: string; expedition_id: string; slug: string; title: string; cover_url: string | null; mode: "solo" | "cordada";
  day_index: number; total_days: number; days_done: number; meters: number; goal_meters: number; today_claimed: boolean;
  /** cordada (E3): dias protegidos contam para o cume, sem metro; progress_meters = metros + dias protegidos × 100 */
  protected_days?: number; progress_meters?: number; cordada_id?: string | null; cordada_members?: number | null;
}
export interface ExpeditionLevelInfo { index: number; name: string; floor: number; next_name: string | null; next_floor: number | null; remaining: number | null }
export interface ExpeditionsHub { enabled: boolean; altitude: number; level: ExpeditionLevelInfo | null; active: ActiveExpedition[]; completed?: CompletedExpedition[]; catalog: ExpeditionCatalogItem[]; pending_invites?: number; cordada_limits?: { min: number; max: number } }

export interface ExpeditionTask { kind: "workout" | "meal" | "supplement"; id: string; title: string; detail: string; done: boolean }
export interface ExpeditionToday {
  expedition_id: string; title: string; slug: string; cover_url: string | null; participant_id: string; date: string; day_index: number; total_days: number;
  goal_meters: number; meters: number; day_meters: number; tasks: ExpeditionTask[]; planned: number; done_count: number; fallback_rule: boolean;
  fulfilled: boolean; claimed: boolean; altitude: number; level: ExpeditionLevelInfo;
  /** a expedição já chegou ao cume: o dia abre no estado concluído, sem confirmar */
  completed?: boolean; finished_at?: string | null;
}
export interface ClaimResult {
  fulfilled: boolean; claimed: boolean; new: boolean; gained: number; altitude_from: number; altitude_to: number;
  expedition_meters_from: number; expedition_meters_to: number; goal_meters: number; level_from: ExpeditionLevelInfo; level_to: ExpeditionLevelInfo;
  level_up: boolean; expedition_completed: boolean;
  /** E2: bônus de altitude das medalhas novas (fora do teto de 100 m/dia) */
  bonus_gained?: number;
  /** E2: conquistas novas, selos depois medalhas */
  achievements?: Array<{ kind: "selo" | "medalha"; key: string; nivel: number; bonus_meters: number; conquistado_em: string }>;
  /** E2: eventos de animação na ordem dia → cume → selo → medalha (o servidor já confirmou) */
  events?: ClaimEvent[];
}
export type ClaimEvent =
  | { tipo: "dia"; dia: number; de: number; para: number }
  | { tipo: "cume"; titulo: string; slug: string; metros: number; capa: string | null }
  | { tipo: "selo"; id: string; data: string }
  | { tipo: "medalha"; id: string; nivel: number; bonus_meters: number };

/** Hub: altitude, nível, subidas ativas e catálogo da clínica. `enabled=false` quando a clínica não ligou Expedições; null sem paciente. */
export async function getExpeditionsHub(): Promise<ExpeditionsHub | null> {
  const { data, error } = await supabase.rpc("my_expeditions_hub");
  if (error) throw error;
  if (!data) return null;
  const d = data as Partial<ExpeditionsHub>;
  if (!d.enabled) return { enabled: false, altitude: 0, level: null, active: [], catalog: [] };
  return { enabled: true, altitude: Number(d.altitude ?? 0), level: d.level ?? null, active: Array.isArray(d.active) ? d.active : [], pending_invites: Number(d.pending_invites ?? 0), cordada_limits: d.cordada_limits, completed: Array.isArray(d.completed) ? d.completed : [], catalog: Array.isArray(d.catalog) ? d.catalog : [] };
}

export async function joinExpedition(expeditionId: string, mode: "solo" | "cordada" = "solo"): Promise<{ participant_id: string; cordada_id?: string; invite_code?: string }> {
  const { data, error } = await supabase.rpc("join_expedition", { p_expedition: expeditionId, p_mode: mode });
  if (error) throw error;
  return data as { participant_id: string; cordada_id?: string; invite_code?: string };
}

export async function getExpeditionToday(expeditionId: string): Promise<ExpeditionToday | null> {
  const { data, error } = await supabase.rpc("expedition_today", { p_expedition: expeditionId });
  if (error) throw error;
  return (data as ExpeditionToday | null) ?? null;
}

export async function claimExpeditionDay(expeditionId: string): Promise<ClaimResult> {
  const { data, error } = await supabase.rpc("claim_expedition_day", { p_expedition: expeditionId });
  if (error) throw error;
  return data as ClaimResult;
}

/** Meta coletiva do Cume Coletivo (Entrega 5): metros somados da CLÍNICA no mês, só agregado (nenhum nome). `enabled=false` quando a clínica não ligou Expedições. */
export interface CollectiveGoal { enabled: boolean; goal?: number; meters?: number; contributors?: number; reached?: boolean; remaining?: number; my_meters?: number; month_start?: string; month_end?: string }
export async function getCollectiveGoal(): Promise<CollectiveGoal | null> {
  const { data, error } = await supabase.rpc("my_collective_goal");
  if (error) throw error;
  return (data as CollectiveGoal | null) ?? null;
}
