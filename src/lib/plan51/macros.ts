import type { ItemRow, PlanOption } from "./types";

export interface OptionMacros {
  protein_g: number; carb_g: number; fat_g: number;
  /** Itens (não opcionais) que ficaram sem valor: o número é parcial e vem com "≈". */
  missing: number;
}

const unitNorm = (u: string | null) => (u ?? "").trim().toLowerCase();

/** Gramas do item: quantity × gramas por unidade; g/ml valem a própria quantidade; unidade sem gramas = desconhecido. */
export function itemGrams(i: ItemRow): number | null {
  if (i.quantity == null) return null;
  if (i.gramsPerUnit != null) return i.quantity * i.gramsPerUnit;
  const u = unitNorm(i.unit);
  if (u === "" || u === "g" || u === "ml") return i.quantity;
  if (u === "kg" || u === "l") return i.quantity * 1000;
  return null;
}

const hasValue = (i: ItemRow) => i.protein100 != null || i.carb100 != null || i.fat100 != null;

/** Macros da opção = soma de gramas/100 × valores por 100 g. Item sem valor não vira 0: conta em `missing`. Sem nenhum item com valor → null (a tela mostra traço). */
export function optionMacros(items: ItemRow[]): OptionMacros | null {
  const used = items.filter((i) => !i.optional);
  let any = false, missing = 0, p = 0, c = 0, f = 0;
  for (const i of used) {
    const g = itemGrams(i);
    if (g == null || !hasValue(i)) { missing++; continue; }
    any = true;
    p += (g / 100) * (i.protein100 ?? 0);
    c += (g / 100) * (i.carb100 ?? 0);
    f += (g / 100) * (i.fat100 ?? 0);
  }
  return any ? { protein_g: p, carb_g: c, fat_g: f, missing } : null;
}

/** kcal da opção: o declarado no plano; sem ele, a soma dos itens com valor; sem nada, 0. */
export function optionKcal(o: Pick<PlanOption, "kcal" | "items">): number {
  if (o.kcal != null) return o.kcal;
  let k = 0;
  for (const i of o.items) {
    const g = itemGrams(i);
    if (!i.optional && g != null && i.kcal100 != null) k += (g / 100) * i.kcal100;
  }
  return k;
}

/** Quantidade como o paciente lê: "170 g", "2 un.", ou só o nome quando não há quantidade. */
export function itemQty(i: ItemRow): string {
  if (i.quantity == null) return "";
  const q = Number.isInteger(i.quantity) ? String(i.quantity) : String(Math.round(i.quantity * 10) / 10).replace(".", ",");
  return `${q}${i.unit ? ` ${i.unit}` : ""}`;
}
