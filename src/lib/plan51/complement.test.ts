import { describe, expect, it } from "vitest";
import { buildPlan51 } from "./planModel";
import { currentMeal } from "./clock";
import { planEnergy } from "./dayTotals";

describe("complemento diário e observações no app (#3428 C07)", () => {
  const plan = buildPlan51({
    title: "Plano", status: "active", notes: "Beba água", target: { kcal: null, protein_g: null, carb_g: null, fat_g: null },
    meals: [
      { id: "a", time: "12:00", name: "Almoço", items: ["Arroz"], calories: 500, options: [], done: false, notes: "Mastigar devagar" },
      { id: "c", time: "", name: "Complemento diário", items: ["Whey"], calories: 120, options: [], done: false, complement: true },
    ],
  });
  it("entra na conta do dia e não vira a refeição da hora", () => {
    expect(planEnergy(plan).total).toBe(620);
    expect(currentMeal(plan.meals, new Date(2026, 11, 22, 3, 0))?.id).toBe("a");
  });
  it("leva as observações", () => {
    expect([plan.notes, plan.meals[0].notes, plan.meals[1].complement]).toEqual(["Beba água", "Mastigar devagar", true]);
  });
});
