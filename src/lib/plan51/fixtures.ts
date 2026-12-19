// Plano de teste no formato do plano real dos prints (Café B1–B4, Almoço A1–A4, Lanche L1–L4, Jantar J1–J4), meta 1.940 kcal.
// Só os testes importam este arquivo.
import type { ItemRow, Plan51, PlanMeal } from "./types";

const it = (name: string, quantity: number, unit: string, k: number, p: number, c: number, f: number): ItemRow =>
  ({ name, quantity, unit, gramsPerUnit: null, kcal100: k, protein100: p, carb100: c, fat100: f, optional: false });

const opts = (code: string, kcals: number[], items: Record<number, ItemRow[]> = {}) =>
  kcals.map((k, i) => ({ index: i + 1, code: `${code}${i + 1}`, name: `Prato ${code}${i + 1}`, kcal: k, textItems: [`Item ${code}${i + 1}`], items: items[i + 1] ?? [] }));

// B1: 100 g banana + 30 g whey + 40 g aveia + 250 ml leite → P ≈ 39,2 · C ≈ 63,4 · G ≈ 5,2
export const B1_ITEMS = [it("Banana", 100, "g", 89, 1.1, 23, 0.3), it("Whey", 30, "g", 400, 80, 5, 4), it("Aveia", 40, "g", 394, 13.9, 66, 8.5), it("Leite desnatado", 250, "ml", 35, 3.4, 5, 0.1)];

export const MEALS: PlanMeal[] = [
  { id: "m-cafe", time: "07:00", name: "Café da manhã", options: opts("B", [453, 375, 417, 383], { 1: B1_ITEMS }) },
  { id: "m-almoco", time: "12:30", name: "Almoço", options: opts("A", [570, 567, 537, 615]) },
  { id: "m-lanche", time: "16:00", name: "Lanche da tarde", options: opts("L", [270, 257, 244, 268]) },
  { id: "m-jantar", time: "20:00", name: "Jantar", options: opts("J", [672, 591, 556, 562]) },
];

export const PLAN_WITH_TARGET: Plan51 = { title: "Plano", target: { kcal: 1940, protein_g: 145, carb_g: 215, fat_g: 55 }, meals: MEALS };
export const PLAN_NO_TARGET: Plan51 = { title: "Plano", target: { kcal: null, protein_g: null, carb_g: null, fat_g: null }, meals: MEALS };
