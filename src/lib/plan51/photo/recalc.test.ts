import { describe, expect, it } from "vitest";
import { applyFood, canSave, itemsFromEstimate, kcalBand, newItemFromFood, stepItem, sumItems } from "./recalc";
import { targetSize } from "./compress";
import { pickMealByTime, slotFromMeal } from "./pickMeal";

const res = { items: [
  { name: "Arroz branco", grams: 120, confidence: 0.9, uncertain: false, food_id: "a", kcal_100g: 130, protein_100g: 2.5, carb_100g: 28, fat_100g: 0.2, matched: true },
  { name: "Molho misterioso", grams: 50, confidence: 0.3, uncertain: true, food_id: null, kcal_100g: 0, protein_100g: 0, carb_100g: 0, fat_100g: 0, matched: false },
] };

describe("recálculo por 100 g", () => {
  it("lê a resposta e calcula pelos valores por 100 g", () => {
    const [a, b] = itemsFromEstimate(res);
    expect(a.kcal).toBe(156);
    expect(b.matched).toBe(false);
  });
  it("− e + andam 10 g e recalculam; limites 10 g e 2000 g", () => {
    const [a] = itemsFromEstimate(res);
    expect(stepItem(a, 1)).toMatchObject({ grams: 130, kcal: 169 });
    expect(stepItem(a, -1)).toMatchObject({ grams: 110, kcal: 143 });
    expect(stepItem({ ...a, grams: 10 }, -1).grams).toBe(10);
    expect(stepItem({ ...a, grams: 2000 }, 1).grams).toBe(2000);
  });
  it("item sem par fica fora da soma e bloqueia salvar até escolher ou remover", () => {
    const items = itemsFromEstimate(res);
    expect(sumItems(items).kcal).toBe(156);
    expect(canSave(items)).toBe(false);
    expect(canSave([items[0]])).toBe(true);
    const chosen = applyFood(items[1], { id: "f", name: "Molho de tomate", kcal_100g: 30, protein_100g: 1, carb_100g: 6, fat_100g: 0.3 });
    expect(chosen).toMatchObject({ matched: true, kcal: 15, food_id: "f" });
    expect(canSave([items[0], chosen])).toBe(true);
    expect(canSave([])).toBe(false);
  });
  it("+ Item entra com 100 g da lista", () => {
    expect(newItemFromFood({ id: "x", name: "Banana", kcal_100g: 89, protein_100g: 1.1, carb_100g: 23, fat_100g: 0.3 }, "k")).toMatchObject({ grams: 100, kcal: 89, matched: true });
  });
});

describe("faixa", () => {
  it("é ±12% do total ajustado", () => {
    expect(kcalBand(500)).toEqual({ min: 440, max: 560 });
    expect(kcalBand(540)).toEqual({ min: 475, max: 605 });
    expect(kcalBand(0)).toEqual({ min: 0, max: 0 });
  });
});

describe("compressão", () => {
  it("limita o lado maior a 1280 px mantendo a proporção", () => {
    expect(targetSize(4000, 3000)).toEqual({ width: 1280, height: 960 });
    expect(targetSize(3000, 4000)).toEqual({ width: 960, height: 1280 });
    expect(targetSize(800, 600)).toEqual({ width: 800, height: 600 });
    expect(targetSize(0, 10)).toEqual({ width: 0, height: 0 });
  });
});

describe("refeição pela hora", () => {
  const meals = [{ id: "1", name: "Café da manhã", time: "07:30" }, { id: "2", name: "Almoço", time: "12:30" }, { id: "3", name: "Jantar", time: "19:30" }];
  it("escolhe a mais próxima", () => {
    expect(pickMealByTime(meals, new Date(2026, 11, 19, 12, 10))?.id).toBe("2");
    expect(pickMealByTime(meals, new Date(2026, 11, 19, 18, 0))?.id).toBe("3");
    expect(pickMealByTime([], new Date())).toBeNull();
  });
  it("meal_slot pelo nome", () => {
    expect(slotFromMeal("Almoço", 3)).toBe("almoco");
    expect(slotFromMeal("Lanche da tarde", 3)).toBe("lanche_tarde");
    expect(slotFromMeal("Café da manhã", 3)).toBe("cafe");
    expect(slotFromMeal("Lanche", 16)).toBe("lanche_tarde");
  });
});
