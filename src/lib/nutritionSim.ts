// "Simular meu dia" (Quadro #2055, Entrega 4). Puro. Os números vêm da RPC my_nutrition_simulation (conta feita no servidor, uma chamada, só para a própria paciente);
// aqui ficam os tipos, o texto para leigo e a montagem da escolha (uma opção por refeição). Regra: especificacao-v2.txt, NUT-04 e "Simulador: valores estimados e margem de preparo".
export type ItemReason = "sem_quantidade" | "sem_conversao" | "sem_macros";
export type TargetStatus = "dentro" | "abaixo" | "acima" | "sem_meta" | "sem_total";

export interface SimItem { id: string; name: string; quantity: number | null; unit: string | null; optional: boolean; counted: boolean; included: boolean; reason: ItemReason | null; kcal: number | null }
export interface SimOption { index: number; text_items: string[]; declared_kcal: number | null; items: SimItem[]; counted_items: number; missing_items: number; kcal: number | null }
export interface SimMeal { meal_id: string; name: string | null; time: string | null; can_skip: boolean; selected: number; range_kcal: { min: number; max: number } | null; options: SimOption[] }
export interface SimTotal { counted_items: number; missing_items: number; kcal: number | null; protein_g: number | null; carb_g: number | null; fat_g: number | null; kcal_with_margin: number | null; complete: boolean; incomplete_meals: string[] }
export interface Simulation {
  has_plan: boolean; plan_id?: string; title?: string; notice?: string;
  target?: { kcal: number | null; protein_g: number | null; carb_g: number | null; fat_g: number | null };
  margin?: { kcal: number; source: "simulacao" | "plano" | "padrao" };
  meals?: SimMeal[]; total?: SimTotal;
  vs_target?: { status: TargetStatus; kcal_diff_min: number | null; kcal_diff_max: number | null; protein_g_diff: number | null; carb_g_diff: number | null; fat_g_diff: number | null };
}
export interface SimSelection { options: Record<string, number>; optional: string[] }
export const EMPTY_SELECTION: SimSelection = { options: {}, optional: [] };

export const ESTIMATE_BADGE = "Valores estimados";
export const NO_DATA_TEXT = "Sem informação nutricional";
export const NOT_INCLUDED = "Hoje não vou comer";
export const SIM_INTRO = "Escolha uma opção por refeição e veja o total estimado do seu dia. É só uma simulação: ela não muda o seu plano.";
export const REASON_TEXT: Record<ItemReason, string> = {
  sem_quantidade: "sem quantidade, fora do total",
  sem_conversao: "unidade sem conversão para gramas, fora do total",
  sem_macros: "sem informação nutricional, fora do total",
};

const num = (v: number, d = 0) => v.toLocaleString("pt-BR", { maximumFractionDigits: d });

/** "≈ 854 kcal" (sempre com ≈: é estimativa) ou o texto de dado faltando; nunca "0" no lugar de dado que falta. */
export const kcalText = (v: number | null | undefined): string => (v == null ? NO_DATA_TEXT : `≈ ${num(v)} kcal`);
export const gramsText = (v: number | null | undefined): string => (v == null ? "sem informação" : `≈ ${num(v, 1)} g`);

export function optionKcalText(o: SimOption): string {
  if (o.counted_items === 0) return NO_DATA_TEXT;
  return o.missing_items > 0 ? `${kcalText(o.kcal)}, com itens fora` : kcalText(o.kcal);
}

export function rangeText(r: SimMeal["range_kcal"]): string | null {
  if (!r || r.min === r.max) return null;
  return `entre ≈ ${num(r.min)} e ≈ ${num(r.max)} kcal`;
}

/** Mensagem sobre a meta do dia, sem tom de cobrança. As diferenças saem dos números já arredondados que a tela mostra. */
export function targetMessage(sim: Simulation): string {
  const v = sim.vs_target; const t = sim.target?.kcal; const tot = sim.total;
  if (!v || v.status === "sem_meta") return "Sua nutricionista ainda não definiu uma meta de calorias para o dia.";
  if (v.status === "sem_total" || !tot || tot.kcal == null || tot.kcal_with_margin == null || t == null) return "Faltam valores nutricionais para comparar com a sua meta.";
  const rLo = Math.round(tot.kcal); const rHi = Math.round(tot.kcal_with_margin); const rT = Math.round(t);
  const range = `de ${num(rLo)} a ${num(rHi)} kcal`;
  if (v.status === "dentro") return `Sua meta de ${num(t)} kcal está dentro da faixa estimada do dia (${range}).`;
  if (v.status === "abaixo") return `A faixa estimada do dia (${range}) fica ${num(rT - rHi)} a ${num(rT - rLo)} kcal abaixo da sua meta de ${num(t)} kcal.`;
  return `A faixa estimada do dia (${range}) fica ${num(rLo - rT)} a ${num(rHi - rT)} kcal acima da sua meta de ${num(t)} kcal.`;
}

export function macroDiffText(diff: number | null | undefined): string | null {
  if (diff == null) return null;
  if (Math.abs(diff) < 0.05) return "na meta";
  return diff < 0 ? `faltam ≈ ${num(Math.abs(diff), 1)} g` : `passa ≈ ${num(diff, 1)} g`;
}

export function missingText(t: SimTotal): string | null {
  if (t.missing_items === 0 && t.incomplete_meals.length === 0) return null;
  const items = t.missing_items === 0 ? "" : `${t.missing_items} ${t.missing_items === 1 ? "alimento ficou fora" : "alimentos ficaram fora"} do total por falta de informação.`;
  const where = t.incomplete_meals.length ? ` Refeições com dado faltando: ${t.incomplete_meals.join(", ")}.` : "";
  return `${items}${where}`.trim();
}

export const withOption = (sel: SimSelection, mealId: string, index: number): SimSelection => ({ ...sel, options: { ...sel.options, [mealId]: index } });
export function withOptional(sel: SimSelection, itemId: string, on: boolean): SimSelection {
  const rest = sel.optional.filter((x) => x !== itemId);
  return { ...sel, optional: on ? [...rest, itemId] : rest };
}
