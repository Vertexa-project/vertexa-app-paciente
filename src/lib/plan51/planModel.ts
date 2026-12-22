import { allOptions } from "@/lib/mealOptions";
import type { NutritionPlanView } from "@/lib/api/plan";
import type { ItemRow, Plan51 } from "./types";

/** meal_option_items agrupados: mealId → optionIndex → itens na ordem. */
export type ItemsByMeal = Record<string, Record<number, ItemRow[]>>;

/** Junta a leitura do plano (meals/options) com meal_option_items. Planos antigos sem código/itens seguem funcionando (código "Op. N", sem macros). */
export function buildPlan51(view: NutritionPlanView, itemsByMeal: ItemsByMeal = {}): Plan51 {
  return {
    title: view.title,
    notes: view.notes,
    target: { kcal: view.target?.kcal ?? null, protein_g: view.target?.protein_g ?? null, carb_g: view.target?.carb_g ?? null, fat_g: view.target?.fat_g ?? null },
    meals: view.meals.map((m) => ({
      id: m.id,
      time: m.time,
      name: m.name,
      notes: m.notes,
      complement: m.complement,
      options: allOptions(m, m.options).map((o) => ({
        index: o.index,
        code: o.code ?? `Op. ${o.index}`,
        name: o.name ?? o.items.slice(0, 2).join(", "),
        kcal: o.calories,
        textItems: o.items,
        items: itemsByMeal[m.id]?.[o.index] ?? [],
      })),
    })),
  };
}

/** Linha crua de meal_option_items → ItemRow (números vêm como string do PostgREST em numeric). */
export function toItemRow(r: Record<string, unknown>): ItemRow {
  const n = (v: unknown): number | null => { if (v == null || v === "") return null; const x = Number(v); return Number.isFinite(x) ? x : null; };
  return {
    name: String(r.name ?? ""), quantity: n(r.quantity), unit: typeof r.unit === "string" ? r.unit : null, gramsPerUnit: n(r.grams_per_unit),
    kcal100: n(r.kcal_100g), protein100: n(r.protein_100g), carb100: n(r.carb_100g), fat100: n(r.fat_100g), optional: r.optional === true,
  };
}
