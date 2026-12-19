import { describe, expect, it } from "vitest";
import { chosenKcal, consumed, dayTotal, diffText, logMacros, macroGoals, remainingOf, simulate } from "./dayTotals";
import { MEALS, PLAN_NO_TARGET, PLAN_WITH_TARGET } from "./fixtures";
import type { LogRow } from "./types";

const log = (mealId: string, optionIndex: number | null, portion = 1): LogRow => ({ mealId, optionIndex, portion });

describe("total do dia: meta × soma das opções", () => {
  it("com meta (target_kcal) o total é a meta, mesmo que as opções somem outra coisa", () => {
    expect(dayTotal(PLAN_WITH_TARGET, {})).toEqual({ kcal: 1940, fromTarget: true });
  });
  it("sem meta soma o kcal da opção escolhida de cada refeição (padrão a 1ª)", () => {
    expect(dayTotal(PLAN_NO_TARGET, {})).toEqual({ kcal: 453 + 570 + 270 + 672, fromTarget: false });
  });
  it("trocar a opção sugerida muda a soma", () => {
    expect(chosenKcal(PLAN_NO_TARGET, { "m-cafe": 2, "m-jantar": 4 })).toBe(375 + 570 + 270 + 562);
  });
});

describe("consumido, porção e restante", () => {
  it("exemplo do aceite: Café B1 (453) + Almoço A1 (570) → consumido 1.023, restante 917, 53%", () => {
    const eaten = consumed(PLAN_WITH_TARGET, [log("m-cafe", null), log("m-almoco", null)], []);
    expect(eaten.kcal).toBe(1023);
    expect(remainingOf(1940, eaten.kcal)).toEqual({ remaining: 917, over: 0, pct: 53 });
  });
  it("a porção multiplica o kcal do registro; Pulei (0) vale zero", () => {
    expect(logMacros(PLAN_WITH_TARGET, log("m-lanche", 2, 0.5)).kcal).toBe(128.5);
    expect(logMacros(PLAN_WITH_TARGET, log("m-lanche", 2, 1.5)).kcal).toBe(385.5);
    expect(logMacros(PLAN_WITH_TARGET, log("m-lanche", 2, 0)).kcal).toBe(0);
  });
  it("soma registros livres (food_entries) ao consumido", () => {
    const e = consumed(PLAN_WITH_TARGET, [log("m-cafe", null)], [{ mealId: "m-almoco", kcal: 540, protein_g: 30, carb_g: 60, fat_g: 20 }]);
    expect(e.kcal).toBe(993);
    expect(e.protein_g).toBeGreaterThanOrEqual(30);
  });
  it("registro de refeição ou opção que não existe mais vale 0 (não quebra)", () => {
    expect(consumed(PLAN_WITH_TARGET, [log("sumiu", null), log("m-cafe", 9)], []).kcal).toBe(0);
  });
  it("restante NUNCA é negativo: passou do total, restante 0 e 'acima' mostra o excesso", () => {
    expect(remainingOf(1940, 2170)).toEqual({ remaining: 0, over: 230, pct: 112 });
    expect(remainingOf(1940, 1940)).toEqual({ remaining: 0, over: 0, pct: 100 });
  });
});

describe("macros do dia", () => {
  it("a meta target_* manda; sem ela, soma das opções escolhidas pelos itens", () => {
    expect(macroGoals(PLAN_WITH_TARGET, {})).toEqual({ protein_g: 145, carb_g: 215, fat_g: 55 });
    const g = macroGoals(PLAN_NO_TARGET, {});
    expect(g.protein_g).toBe(39); // só o Café B1 tem itens com valor
    expect(g.carb_g).toBe(63);
  });
  it("sem nenhum item com valor não há número de macro (null, a tela mostra traço)", () => {
    const plan = { ...PLAN_NO_TARGET, meals: MEALS.slice(1) };
    expect(macroGoals(plan, {})).toEqual({ protein_g: null, carb_g: null, fat_g: null });
  });
  it("consumido em macros vem dos itens da opção registrada × porção", () => {
    const one = consumed(PLAN_NO_TARGET, [log("m-cafe", null, 1)], []);
    const half = consumed(PLAN_NO_TARGET, [log("m-cafe", null, 0.5)], []);
    expect(one.protein_g).toBe(39);
    expect(half.protein_g).toBe(20);
  });
});

describe("Planejar meu dia (simulação)", () => {
  it("mostra o total e a diferença para o plano", () => {
    const s = simulate(PLAN_NO_TARGET, { "m-cafe": 2 });
    expect(s).toEqual({ kcal: 375 + 570 + 270 + 672, planKcal: 1965, diff: -78 });
    expect(diffText(-78, 1965)).toBe("78 kcal abaixo do plano");
    expect(diffText(120, 1940)).toBe("120 kcal acima do plano");
    expect(diffText(0, 1940)).toBe("Igual ao plano de 1.940 kcal");
  });
});
