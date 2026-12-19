import { describe, expect, it } from "vitest";
import { itemGrams, itemQty, optionKcal, optionMacros } from "./macros";
import { B1_ITEMS } from "./fixtures";
import type { ItemRow } from "./types";

const row = (o: Partial<ItemRow>): ItemRow => ({ name: "x", quantity: 100, unit: "g", gramsPerUnit: null, kcal100: null, protein100: null, carb100: null, fat100: null, optional: false, ...o });

describe("macros da opção", () => {
  it("soma gramas/100 × valores por 100 g de cada item", () => {
    const m = optionMacros(B1_ITEMS)!;
    expect(m.protein_g).toBeCloseTo(39.16, 1);
    expect(m.carb_g).toBeCloseTo(63.4, 1);
    expect(m.missing).toBe(0);
  });
  it("item sem valor NÃO vira 0: fica de fora e conta em 'missing' (a tela mostra ≈ e o aviso)", () => {
    const m = optionMacros([row({ protein100: 10, carb100: 0, fat100: 0 }), row({ name: "sem valor" })])!;
    expect(m.protein_g).toBe(10);
    expect(m.missing).toBe(1);
  });
  it("sem nenhum item com valor devolve null (traço, nunca 0 g)", () => {
    expect(optionMacros([row({}), row({})])).toBeNull();
    expect(optionMacros([])).toBeNull();
  });
  it("item opcional não entra na soma", () => {
    expect(optionMacros([row({ protein100: 10 }), row({ protein100: 50, optional: true })])!.protein_g).toBe(10);
  });
  it("gramas: g/ml valem a quantidade; unidade usa gramas por unidade; unidade sem gramas é desconhecida", () => {
    expect(itemGrams(row({ quantity: 250, unit: "ml" }))).toBe(250);
    expect(itemGrams(row({ quantity: 2, unit: "un.", gramsPerUnit: 50 }))).toBe(100);
    expect(itemGrams(row({ quantity: 1, unit: "fatia" }))).toBeNull();
    expect(optionMacros([row({ quantity: 1, unit: "fatia", protein100: 9 })])).toBeNull();
  });
  it("kcal da opção: o declarado; sem ele, a soma dos itens com valor", () => {
    expect(optionKcal({ kcal: 453, items: [] })).toBe(453);
    expect(optionKcal({ kcal: null, items: [row({ kcal100: 200 })] })).toBe(200);
  });
  it("quantidade legível", () => {
    expect(itemQty(row({ quantity: 170, unit: "g" }))).toBe("170 g");
    expect(itemQty(row({ quantity: 1.5, unit: "un." }))).toBe("1,5 un.");
    expect(itemQty(row({ quantity: null }))).toBe("");
  });
});
