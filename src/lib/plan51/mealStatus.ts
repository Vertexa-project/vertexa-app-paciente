import { logMacros, optionOf, chosenOption, type Chosen } from "./dayTotals";
import { optionKcal } from "./macros";
import type { EntryRow, LogRow, Plan51, PlanMeal } from "./types";

export interface MealStatus {
  state: "done" | "skipped" | "pending";
  /** Código da opção registrada ("B1"), "texto"/"foto" para registro livre; no pendente, o da opção sugerida (ou "N opções"). */
  code: string;
  kcal: number;
  /** kcal aproximado (média das opções, pendente com várias opções e nenhuma escolhida). */
  approx: boolean;
  optionIndex: number | null;
  /** Há registro livre ligado a esta refeição (texto/foto). */
  viaEntry: boolean;
}

const ENTRY_CODE: Record<string, string> = { texto: "texto", foto: "foto", rotulo: "rótulo", codigo: "código" };

/** Estado da refeição hoje (lista do Plano). Feita = registro do plano com porção > 0 ou registro livre ligado a ela. */
export function mealStatus(plan: Plan51, meal: PlanMeal, logs: LogRow[], entries: EntryRow[], chosen: Chosen): MealStatus {
  const log = logs.find((l) => l.mealId === meal.id);
  if (log && log.portion > 0) {
    const opt = optionOf(meal, log.optionIndex);
    return { state: "done", code: opt?.code ?? "", kcal: Math.round(logMacros(plan, log).kcal), approx: false, optionIndex: log.optionIndex ?? 1, viaEntry: false };
  }
  const entry = entries.find((e) => e.mealId === meal.id);
  if (entry) return { state: "done", code: ENTRY_CODE[entry.source ?? ""] ?? "registro", kcal: Math.round(entry.kcal), approx: false, optionIndex: null, viaEntry: true };
  if (log) return { state: "skipped", code: "Pulei", kcal: 0, approx: false, optionIndex: log.optionIndex ?? 1, viaEntry: false };
  const picked = chosen[meal.id] != null;
  if (!picked && meal.options.length > 1) {
    const avg = meal.options.reduce((s, o) => s + optionKcal(o), 0) / meal.options.length;
    return { state: "pending", code: `${meal.options.length} opções`, kcal: Math.round(avg), approx: true, optionIndex: null, viaEntry: false };
  }
  const o = chosenOption(meal, chosen);
  return { state: "pending", code: o?.code ?? "", kcal: o ? Math.round(optionKcal(o)) : 0, approx: false, optionIndex: o?.index ?? 1, viaEntry: false };
}
