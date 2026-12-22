// Contas do dia do plano 5.1 (Tela 1, diário, Planejar). Puro: nenhuma leitura ou gravação aqui.
import { optionKcal, optionMacros } from "./macros";
import type { EntryRow, LogRow, Macros, Plan51, PlanMeal, PlanOption } from "./types";

/** opção sugerida por refeição (mealId → índice); ausente = opção 1. */
export type Chosen = Record<string, number>;

export function optionOf(meal: PlanMeal, index: number | null | undefined): PlanOption | undefined {
  return meal.options.find((o) => o.index === (index ?? 1));
}
export const chosenOption = (meal: PlanMeal, chosen: Chosen): PlanOption => optionOf(meal, chosen[meal.id]) ?? meal.options[0];

/** Soma do kcal da opção escolhida (padrão a 1ª) de cada refeição. */
export function chosenKcal(plan: Plan51, chosen: Chosen): number {
  return plan.meals.reduce((s, m) => s + (m.options.length ? optionKcal(chosenOption(m, chosen)) : 0), 0);
}

/** Total do plano = soma das refeições (opção 1, kcal gravado), a mesma conta e o mesmo aviso do painel (planEnergy). */
export function planEnergy(plan: Plan51): { total: number | null; counted: number; meals: number } {
  const known = plan.meals.map((m) => m.options[0]?.kcal).filter((k): k is number => typeof k === "number" && Number.isFinite(k));
  return { total: known.length ? known.reduce((a, b) => a + b, 0) : null, counted: known.length, meals: plan.meals.length };
}
export function planTotalText(plan: Plan51): string {
  const e = planEnergy(plan);
  if (e.total == null) return "Total do plano: calorias não calculadas";
  const n = Math.round(e.total).toLocaleString("pt-BR");
  return e.counted < e.meals ? `Total do plano ≈ ${n} kcal · ${e.counted} de ${e.meals} refeições com calorias` : `Total do plano ${n} kcal`;
}

/** Referência do dia: a META da nutricionista quando existe (mostrada como meta); senão a soma das opções escolhidas. */
export function dayTotal(plan: Plan51, chosen: Chosen): { kcal: number; fromTarget: boolean } {
  if (plan.target.kcal != null && plan.target.kcal > 0) return { kcal: Math.round(plan.target.kcal), fromTarget: true };
  return { kcal: Math.round(chosenKcal(plan, chosen)), fromTarget: false };
}

/** Meta de cada macro: target_* se houver; senão a soma das opções escolhidas pelos itens (null se nenhuma opção tem valores). */
export function macroGoals(plan: Plan51, chosen: Chosen): { protein_g: number | null; carb_g: number | null; fat_g: number | null } {
  let p = 0, c = 0, f = 0, any = false;
  for (const m of plan.meals) {
    if (!m.options.length) continue;
    const mm = optionMacros(chosenOption(m, chosen).items);
    if (mm) { any = true; p += mm.protein_g; c += mm.carb_g; f += mm.fat_g; }
  }
  const t = plan.target;
  return {
    protein_g: t.protein_g ?? (any ? Math.round(p) : null),
    carb_g: t.carb_g ?? (any ? Math.round(c) : null),
    fat_g: t.fat_g ?? (any ? Math.round(f) : null),
  };
}

/** O que um registro de plano vale: opção registrada × porção. Registro órfão (refeição/opção que não existe mais) vale 0. */
export function logMacros(plan: Plan51, log: LogRow): Macros {
  const meal = plan.meals.find((m) => m.id === log.mealId);
  const opt = meal ? optionOf(meal, log.optionIndex) : undefined;
  if (!opt || log.portion <= 0) return { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0 };
  const mm = optionMacros(opt.items);
  return {
    kcal: optionKcal(opt) * log.portion,
    protein_g: (mm?.protein_g ?? 0) * log.portion,
    carb_g: (mm?.carb_g ?? 0) * log.portion,
    fat_g: (mm?.fat_g ?? 0) * log.portion,
  };
}

/** Consumido = registros do plano (× porção) + registros livres. Mesma conta no Plano e no diário. */
export function consumed(plan: Plan51, logs: LogRow[], entries: EntryRow[]): Macros {
  const s: Macros = { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0 };
  for (const l of logs) { const v = logMacros(plan, l); s.kcal += v.kcal; s.protein_g += v.protein_g; s.carb_g += v.carb_g; s.fat_g += v.fat_g; }
  for (const e of entries) { s.kcal += e.kcal; s.protein_g += e.protein_g; s.carb_g += e.carb_g; s.fat_g += e.fat_g; }
  return { kcal: Math.round(s.kcal), protein_g: Math.round(s.protein_g), carb_g: Math.round(s.carb_g), fat_g: Math.round(s.fat_g) };
}

export interface Remaining { remaining: number; over: number; pct: number }

/** Restante nunca é negativo: passou do total, `remaining` = 0 e `over` = quanto passou ("N kcal acima", em laranja). */
export function remainingOf(total: number, eaten: number): Remaining {
  const diff = total - eaten;
  return { remaining: Math.max(0, diff), over: Math.max(0, -diff), pct: total > 0 ? Math.round((eaten / total) * 100) : 0 };
}

/** Fração 0–1 do anel (limitada a 1). */
export const ringFraction = (value: number, goal: number | null): number => (goal && goal > 0 ? Math.min(1, Math.max(0, value / goal)) : 0);

/** Simulação (Tela 7): total das opções escolhidas e diferença para o total do plano. */
export function simulate(plan: Plan51, picks: Chosen): { kcal: number; diff: number; planKcal: number } {
  const kcal = Math.round(chosenKcal(plan, picks));
  const planKcal = dayTotal(plan, {}).kcal;
  return { kcal, planKcal, diff: kcal - planKcal };
}

export function diffText(diff: number, planKcal: number, fromTarget = false): string {
  const n = (v: number) => v.toLocaleString("pt-BR");
  const ref = fromTarget ? "meta" : "plano";
  if (diff === 0) return fromTarget ? `Igual à meta de ${n(planKcal)} kcal` : `Igual ao plano de ${n(planKcal)} kcal`;
  return `${n(Math.abs(diff))} kcal ${diff > 0 ? "acima" : "abaixo"} ${fromTarget ? "da" : "do"} ${ref}`;
}
