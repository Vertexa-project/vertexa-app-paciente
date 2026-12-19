// Dados do plano alimentar 5.1 (Quadro #3429): plano com itens por 100 g, registros do período e texto livre estimado.
import { supabase } from "@/lib/supabase";
import { localDateKey } from "@/lib/pendingLogic";
import { getMyPatientId } from "./patient";
import { getMyNutritionPlan } from "./plan";
import { buildPlan51, toItemRow, type ItemsByMeal } from "@/lib/plan51/planModel";
import type { DayEntry, DayLog } from "@/lib/plan51/diaryWeek";
import type { Plan51 } from "@/lib/plan51/types";
import { FoodLogError } from "./foodLog";

/** Plano do paciente com meal_option_items (todas as opções numa só leitura). null = sem plano. */
export async function getMyPlan51(): Promise<Plan51 | null> {
  const view = await getMyNutritionPlan();
  if (!view || view.meals.length === 0) return null;
  const ids = view.meals.map((m) => m.id);
  const { data, error } = await supabase.from("meal_option_items").select("*").in("meal_id", ids).order("position", { ascending: true });
  // Sem os itens o plano ainda aparece (kcal declarado), só sem macros: não derruba a tela.
  const by: ItemsByMeal = {};
  if (!error) {
    for (const r of (data ?? []) as Record<string, unknown>[]) {
      const m = String(r.meal_id), o = Number(r.option_index);
      ((by[m] ??= {})[o] ??= []).push(toItemRow(r));
    }
  }
  return buildPlan51(view, by);
}

/** Registros de plano (meal_logs) de `from` a `to` (yyyy-mm-dd, inclusive). */
export async function getMealLogsRange(from: string, to: string): Promise<DayLog[]> {
  const patientId = await getMyPatientId();
  if (!patientId) return [];
  const { data, error } = await supabase.from("meal_logs").select("*").eq("patient_id", patientId).gte("consumed_on", from).lte("consumed_on", to);
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    mealId: String(r.meal_id), optionIndex: r.option_index == null ? null : Number(r.option_index),
    portion: r.portion == null ? 1 : Number(r.portion), consumedAt: (r.consumed_at as string | null) ?? null, day: String(r.consumed_on),
  }));
}

/** Registros livres (food_entries) de `from` a `to`. */
export async function getFoodEntriesRange(from: string, to: string): Promise<DayEntry[]> {
  const patientId = await getMyPatientId();
  if (!patientId) return [];
  const { data, error } = await supabase.from("food_entries").select("*").eq("patient_id", patientId).gte("eaten_on", from).lte("eaten_on", to);
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    id: String(r.id), day: String(r.eaten_on), mealId: (r.meal_id as string | null) ?? null, kcal: Number(r.kcal ?? 0), protein_g: Number(r.protein_g ?? 0),
    carb_g: Number(r.carb_g ?? 0), fat_g: Number(r.fat_g ?? 0), source: String(r.source ?? ""), eatenTime: (r.eaten_time as string | null) ?? null,
    note: (r.note as string | null) ?? null, mealSlot: (r.meal_slot as string | null) ?? null,
  }));
}

/** Item reconhecido no texto, com valores por 100 g (o app recalcula sozinho ao mexer nas gramas). */
export interface TextEstimateItem {
  name: string; grams: number | null; matched: boolean; uncertain: boolean;
  kcal: number; protein_g: number; carb_g: number; fat_g: number;
}
export interface TextEstimate {
  dish: string | null;
  items: TextEstimateItem[];
  total: { kcal: number; protein_g: number; carb_g: number; fat_g: number };
  notice: string;
}

/** Pede à vertexa-food-estimate (resposta nova do contrato) a leitura do texto. Não grava nada: é rascunho. */
export async function estimateMealText(input: { text: string; mealId: string | null }): Promise<TextEstimate> {
  const { data, error } = await supabase.functions.invoke("vertexa-food-estimate", { body: { action: "estimate", text: input.text, meal_id: input.mealId } });
  if (error) {
    let status = 0;
    try { status = (error as { context?: Response }).context?.status ?? 0; } catch { /* sem contexto */ }
    if (status === 429) throw new FoodLogError("Você chegou ao limite de estimativas de hoje. Tente amanhã.", "limit");
    throw new FoodLogError("Não consegui estimar agora. Tente de novo em instantes.");
  }
  const d = data as Partial<TextEstimate> & { items?: TextEstimateItem[] };
  return { dish: d.dish ?? null, items: d.items ?? [], total: d.total ?? { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0 }, notice: d.notice ?? "" };
}

export interface TextEntryInput {
  mealId: string; mealSlot: string; note: string;
  items: { name: string; quantity_text: string; kcal: number; protein_g: number; carb_g: number; fat_g: number }[];
  total: { kcal: number; protein_g: number; carb_g: number; fat_g: number };
}

/** Grava o registro de texto já conferido pelo paciente (food_entries, source 'texto', ligado à refeição). */
export async function saveTextEntry(v: TextEntryInput): Promise<void> {
  const patientId = await getMyPatientId();
  if (!patientId) throw new FoodLogError("Não consegui identificar sua conta. Entre de novo.");
  const now = new Date();
  const { error } = await supabase.from("food_entries").insert({
    patient_id: patientId, eaten_on: localDateKey(now), eaten_time: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
    meal_slot: v.mealSlot, meal_id: v.mealId, note: v.note.slice(0, 600), photo_path: null, items: v.items,
    kcal: v.total.kcal, protein_g: v.total.protein_g, carb_g: v.total.carb_g, fat_g: v.total.fat_g, source: "texto",
  });
  if (error) throw new FoodLogError("Não consegui salvar. Tente de novo.");
}
