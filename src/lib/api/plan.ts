import { supabase } from "@/lib/supabase";
import { parseOptions, type MealOption } from "@/lib/mealOptions";
import { getMyPatientId } from "./patient";

// A meal shaped like the mock mealPlan entries the Plan screen already renders.
export interface MealView {
  id: string; // meals.id (uuid estável) — alvo do toggle "feita" (meal_logs). Ausente no mock.
  time: string;
  name: string;
  items: string[];
  calories: number | null;
  done: boolean;
  /** Alternativas cadastradas pela nutricionista (a "Opção 1" é a própria refeição). */
  options: MealOption[];
  /** Código e nome do prato da opção 1 (Quadro #3429); ausentes em planos antigos. */
  code?: string;
  dish?: string;
  /** Observação da refeição e complemento diário, sem horário (Quadro #3428, C07). */
  notes?: string;
  complement?: boolean;
}

export interface PlanTargets { kcal: number | null; protein_g: number | null; carb_g: number | null; fat_g: number | null }

export interface NutritionPlanView {
  title: string;
  status: string;
  meals: MealView[];
  /** Meta da nutricionista (nutrition_plans.target_*), quando definida. */
  target: PlanTargets;
  notes?: string;
}

interface RawMeal {
  id: string;
  time: string | null;
  name: string | null;
  items: string[] | null;
  calories: number | null;
  order_index: number | null;
  options: unknown;
  code?: string | null;
  dish?: string | null;
  notes?: string | null;
  kind?: string | null;
}

const numOrNull = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? n : null;
};

/**
 * Real nutrition plan for the current patient (most recent), with meals ordered by
 * order_index. Returns null when there is no plan so the screen can fall back to mock.
 * Read-only: the web writes nutrition_plans/meals; the app only reads them. No "done"
 * column in the schema -> done is always false.
 */
export async function getMyNutritionPlan(): Promise<NutritionPlanView | null> {
  const patientId = await getMyPatientId();
  if (!patientId) return null;

  const { data: plan, error: planError } = await supabase
    .from("nutrition_plans")
    .select("*") // notes (#3428) pode ainda não existir no banco: "*" não quebra sem ela
    .eq("patient_id", patientId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (planError) throw planError;
  if (!plan) return null;

  const { data, error } = await supabase
    .from("meals")
    .select("*") // code/dish (Quadro #3429) podem ainda não existir no banco: "*" não quebra sem elas
    .eq("nutrition_plan_id", plan.id)
    .order("order_index", { ascending: true });
  if (error) throw error;

  const rows = (data ?? []) as RawMeal[];
  const meals: MealView[] = rows.map((m) => ({
    id: m.id,
    time: m.time ?? "",
    name: m.name ?? "",
    items: m.items ?? [],
    calories: m.calories,
    options: parseOptions(m.options),
    code: m.code?.trim() || undefined,
    dish: m.dish?.trim() || undefined,
    notes: m.notes?.trim() || undefined,
    complement: m.kind === "complemento" || undefined,
    done: false, // "feita" agora vem de meal_logs (getMealsDoneToday), não desta leitura do plano.
  }));

  const t = plan as Record<string, unknown>;
  const target: PlanTargets = { kcal: numOrNull(t.target_kcal), protein_g: numOrNull(t.target_protein_g), carb_g: numOrNull(t.target_carb_g), fat_g: numOrNull(t.target_fat_g) };
  return { title: plan.title ?? "", status: plan.status ?? "", meals, target, notes: String(t.notes ?? "").trim() || undefined };
}