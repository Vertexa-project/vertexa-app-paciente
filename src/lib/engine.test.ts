// Aceite C04: os mesmos números do painel e dos PDFs, nunca meta como total nem 0% sem registro.
import { describe, expect, it } from "vitest";
import { adherenceDetail, adherenceValue, kgText, weightChange, type AdherenceAreaRow } from "./engine";
import { diffText, planTotalText } from "./plan51/dayTotals";
import type { Plan51 } from "./plan51/types";

const meal = (kcal: number | null) => ({ options: [{ index: 1, kcal, items: [] }, { index: 2, kcal: 9999, items: [] }] });
const plan = (kcals: Array<number | null>) => ({ target: { kcal: 2540 }, meals: kcals.map(meal) }) as unknown as Plan51;
const row: AdherenceAreaRow = { area: "treino", previsto: 12, feito: 4, unidade: "treinos", dias_periodo: 14, dias_com_registro: 4, percentual: 33 };

describe("motor único no app", () => {
  it("total do plano é a soma das refeições (opção 1), não a meta, com aviso quando falta kcal", () => {
    expect(planTotalText(plan([500, 835, 1000]))).toBe("Total do plano 2.335 kcal");
    expect(planTotalText(plan([500, null]))).toBe("Total do plano ≈ 500 kcal · 1 de 2 refeições com calorias");
    expect(planTotalText(plan([null]))).toBe("Total do plano: calorias não calculadas");
    expect(diffText(-205, 2540, true)).toBe("205 kcal abaixo da meta");
  });
  it("adesão: mesmo texto do painel; sem registro é 'não registrado'", () => {
    expect(adherenceValue(row)).toBe("33%");
    expect(adherenceDetail(row)).toBe("4 de 12 treinos · registro em 4 de 14 dias");
    expect(adherenceValue({ percentual: null })).toBe("não registrado");
    expect(adherenceDetail({ ...row, previsto: 0 })).toBe("sem previsão no plano");
  });
  it("peso e variação com o sinal certo", () => {
    expect(kgText(83.5)).toBe("83,5kg");
    expect(weightChange({ kg: 83.5, startKg: 88 })).toBe("-4,5kg");
    expect(weightChange({ kg: 89, startKg: 88 })).toBe("+1kg");
    expect(weightChange({ kg: null, startKg: 88 })).toBe("--");
  });
});
