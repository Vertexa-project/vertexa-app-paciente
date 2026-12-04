import { describe, expect, it } from "vitest";
import { EMPTY_SELECTION, NO_DATA_TEXT, gramsText, kcalText, macroDiffText, missingText, optionKcalText, rangeText, targetMessage, withOptional, withOption, type SimOption, type SimTotal, type Simulation } from "./nutritionSim";

const opt = (over: Partial<SimOption> = {}): SimOption => ({ index: 1, text_items: [], declared_kcal: null, items: [], counted_items: 2, missing_items: 0, kcal: 412.5, ...over });
const total = (over: Partial<SimTotal> = {}): SimTotal => ({ counted_items: 5, missing_items: 0, kcal: 854.5, protein_g: 53, carb_g: 118.5, fat_g: 15.3, kcal_with_margin: 954.5, complete: true, incomplete_meals: [], ...over });
const sim = (over: Partial<Simulation> = {}): Simulation => ({
  has_plan: true, target: { kcal: 1000, protein_g: 60, carb_g: null, fat_g: null }, margin: { kcal: 100, source: "padrao" }, total: total(),
  vs_target: { status: "abaixo", kcal_diff_min: -145.5, kcal_diff_max: -45.5, protein_g_diff: -7, carb_g_diff: null, fat_g_diff: null }, ...over,
});

describe("texto do 'Simular meu dia' (sempre estimado, nunca zero)", () => {
  it("kcal com ≈; dado faltando vira 'Sem informação nutricional', não 0", () => {
    expect(kcalText(854.5)).toBe("≈ 855 kcal"); expect(kcalText(null)).toBe(NO_DATA_TEXT); expect(gramsText(null)).toBe("sem informação"); expect(gramsText(53)).toBe("≈ 53 g");
  });
  it("opção sem item calculado, completa e parcial", () => {
    expect(optionKcalText(opt({ counted_items: 0, kcal: null }))).toBe(NO_DATA_TEXT);
    expect(optionKcalText(opt())).toBe("≈ 413 kcal");
    expect(optionKcalText(opt({ missing_items: 1 }))).toBe("≈ 413 kcal, com itens fora");
  });
  it("faixa entre alternativas", () => {
    expect(rangeText({ min: 120, max: 412.5 })).toBe("entre ≈ 120 e ≈ 413 kcal"); expect(rangeText({ min: 5, max: 5 })).toBeNull(); expect(rangeText(null)).toBeNull();
  });
  it("meta: a conta fecha com os números mostrados (855 a 955 contra 1.000 = 45 a 145), sem tom de cobrança", () => {
    expect(targetMessage(sim())).toBe("A faixa estimada do dia (de 855 a 955 kcal) fica 45 a 145 kcal abaixo da sua meta de 1.000 kcal.");
    expect(targetMessage(sim({ vs_target: { ...sim().vs_target!, status: "dentro" } }))).toContain("Sua meta de 1.000 kcal está dentro da faixa estimada");
    expect(targetMessage(sim({ total: total({ kcal: 1010, kcal_with_margin: 1110 }), vs_target: { ...sim().vs_target!, status: "acima" } }))).toContain("fica 10 a 110 kcal acima da sua meta");
    expect(targetMessage(sim({ vs_target: { ...sim().vs_target!, status: "sem_meta" } }))).toContain("ainda não definiu uma meta");
    expect(targetMessage(sim({ total: total({ kcal: null, kcal_with_margin: null }), vs_target: { ...sim().vs_target!, status: "sem_total" } }))).toContain("Faltam valores nutricionais");
    expect(targetMessage(sim())).not.toMatch(/erro|falha|pior|proibid|culpa|errad/i);
  });
  it("macros e itens fora", () => {
    expect(macroDiffText(-7)).toBe("faltam ≈ 7 g"); expect(macroDiffText(3.2)).toBe("passa ≈ 3,2 g"); expect(macroDiffText(0)).toBe("na meta"); expect(macroDiffText(null)).toBeNull();
    expect(missingText(total())).toBeNull();
    expect(missingText(total({ missing_items: 1 }))).toBe("1 alimento ficou fora do total por falta de informação.");
    expect(missingText(total({ missing_items: 3, incomplete_meals: ["Café", "Almoço"] }))).toContain("3 alimentos ficaram fora");
  });
});

describe("escolha: uma opção por refeição", () => {
  it("escolher outra opção substitui a anterior; opcional não duplica", () => {
    const a = withOption(EMPTY_SELECTION, "m", 2); expect(withOption(a, "m", 1).options).toEqual({ m: 1 }); expect(EMPTY_SELECTION.options).toEqual({});
    const o = withOptional(withOptional(EMPTY_SELECTION, "i", true), "i", true); expect(o.optional).toEqual(["i"]); expect(withOptional(o, "i", false).optional).toEqual([]);
  });
});
