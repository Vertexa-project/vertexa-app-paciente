import { describe, expect, it } from "vitest";
import { blockSummary, durationText, weeklyText } from "./planBlocks";

describe("textos de aquecimento, cardio e mobilidade", () => {
  it("tempo e resumo do bloco", () => {
    expect([30, 90, 300, 1200, 3600].map(durationText)).toEqual(["30 s", "1 min 30 s", "5 min", "20 min", "1 h"]);
    expect(blockSummary({ duration_seconds: 900, hr_min: 120, hr_max: 140 })).toBe("15 min · FC 120–140 bpm");
    expect(blockSummary({ distance_m: 2500 })).toBe("2,5 km");
    expect(blockSummary({ sets: 2, reps: 10 })).toBe("2 × 10 repetições");
    expect(blockSummary({})).toBe("");
  });
  it("vezes por semana", () => {
    expect([weeklyText(3), weeklyText(1), weeklyText(7), weeklyText(undefined)]).toEqual(["3 vezes por semana", "1 vez por semana", "Todos os dias", "Na semana"]);
  });
});
