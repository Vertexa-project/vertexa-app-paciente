import { beforeEach, describe, expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], inserted: null as Record<string, unknown> | null }));
vi.mock("./patient", () => ({ getMyPatientId: vi.fn(async () => "pat1") }));
vi.mock("./plan", () => ({ getMyNutritionPlan: vi.fn(async () => ({ meals: [{ id: "m1" }, { id: "m2" }, { id: "m3" }] })) }));
vi.mock("@/lib/supabase", () => {
  const sel: Record<string, unknown> = {};
  sel.eq = () => sel; sel.gte = () => sel;
  sel.then = (r: (v: unknown) => void) => r({ data: h.rows, error: null });
  const del: Record<string, unknown> = {}; del.eq = () => del; del.then = (r: (v: unknown) => void) => r({ error: null });
  return { supabase: { from: () => ({ select: () => sel, delete: () => del, insert: (row: Record<string, unknown>) => { h.inserted = row; return Promise.resolve({ error: null }); } }) } };
});
import { getMealAdherenceToday, getMealLogsSince, getMealsDoneToday, registerMealOption } from "./meals";
beforeEach(() => { h.rows = []; h.inserted = null; });

describe("meal_logs.portion (Quadro #3429)", () => {
  it("Pulei (portion 0) não conta como refeição feita: adesão de hoje, conjunto de feitas e janela semanal ignoram", async () => {
    h.rows = [{ meal_id: "m1", consumed_on: "2026-12-17", portion: 1 }, { meal_id: "m2", consumed_on: "2026-12-17", portion: 0 }, { meal_id: "m3", consumed_on: "2026-12-17", portion: 0.5 }];
    expect([...(await getMealsDoneToday())].sort()).toEqual(["m1", "m3"]);
    expect(await getMealAdherenceToday()).toEqual({ done: 2, total: 3 });
    expect(await getMealLogsSince("2026-12-14")).toHaveLength(2);
  });
  it("linha sem a coluna (antes da migração) vale 1", async () => {
    h.rows = [{ meal_id: "m1", consumed_on: "2026-12-17" }];
    expect((await getMealsDoneToday()).has("m1")).toBe(true);
  });
  it("registerMealOption grava a porção só quando difere de 1 (insert funciona antes da coluna existir)", async () => {
    await registerMealOption({ mealId: "m1", optionIndex: 2, portion: 1.5 });
    expect(h.inserted).toMatchObject({ option_index: 2, portion: 1.5 });
    await registerMealOption({ mealId: "m1", optionIndex: 1 });
    expect(h.inserted).not.toHaveProperty("portion");
    await registerMealOption({ mealId: "m1", optionIndex: 1, portion: 0 });
    expect(h.inserted).toMatchObject({ portion: 0 });
  });
});
