import { describe, expect, it } from "vitest";
import { buildDay, summarizeWeek, weekKeys } from "./diaryWeek";
import { PLAN_WITH_TARGET } from "./fixtures";
import type { DayEntry, DayLog } from "./diaryWeek";

const NOW = new Date(2026, 11, 17, 16, 5); // quinta
const log = (day: string, mealId: string, optionIndex: number | null, at: string, portion = 1): DayLog => ({ day, mealId, optionIndex, portion, consumedAt: `${day}T${at}:00` });

describe("diário", () => {
  it("a semana vai de segunda a domingo", () => {
    expect(weekKeys(NOW)).toEqual(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
  });
  it("o mesmo consumido da Tela 1 (1.023) e a origem de cada registro", () => {
    const d = buildDay(PLAN_WITH_TARGET, "2026-12-17", [log("2026-12-17", "m-cafe", null, "07:10"), log("2026-12-17", "m-almoco", null, "12:40")], [], "2026-12-17");
    expect(d.eaten.kcal).toBe(1023);
    expect(d.items.filter((i) => i.kind === "plan").map((i) => i.origin)).toEqual(["B1 · do plano · 07:10", "A1 · do plano · 12:40"]);
  });
  it("registro livre mostra 'foto' ou 'texto'; hoje lista as refeições pendentes", () => {
    const entries: DayEntry[] = [{ day: "2026-12-17", mealId: "m-lanche", kcal: 300, protein_g: 10, carb_g: 30, fat_g: 10, source: "texto", eatenTime: "16:01:00" }, { day: "2026-12-17", mealId: null, kcal: 100, protein_g: 0, carb_g: 0, fat_g: 0, source: "foto" }];
    const d = buildDay(PLAN_WITH_TARGET, "2026-12-17", [], entries, "2026-12-17");
    expect(d.items.filter((i) => i.kind === "entry").map((i) => i.origin)).toEqual(["texto · 16:01", "foto"]);
    expect(d.items.filter((i) => i.kind === "pending").map((i) => i.mealId)).toEqual(["m-cafe", "m-almoco", "m-jantar"]);
  });
  it("Pulei aparece como pulada e não soma kcal", () => {
    const d = buildDay(PLAN_WITH_TARGET, "2026-12-16", [log("2026-12-16", "m-lanche", null, "16:00", 0)], [], "2026-12-17");
    expect(d.eaten.kcal).toBe(0);
    expect(d.items[0].kind).toBe("skip");
  });
  it("média = kcal/dia dos dias com registro; % no plano = do plano ÷ total registrado", () => {
    const logs = [log("2026-12-16", "m-cafe", null, "07:00"), log("2026-12-16", "m-almoco", null, "12:00"), log("2026-12-17", "m-cafe", null, "07:00")];
    const entries: DayEntry[] = [{ day: "2026-12-17", mealId: null, kcal: 453, protein_g: 0, carb_g: 0, fat_g: 0, source: "foto" }];
    const s = summarizeWeek(PLAN_WITH_TARGET, NOW, logs, entries);
    expect(s.avgKcal).toBe(Math.round((1023 + 906) / 2));
    expect(s.pctPlan).toBe(Math.round(((1023 + 453) / (1023 + 906)) * 100));
  });
});
