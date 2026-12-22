import { describe, expect, it } from "vitest";

import { exerciseLine, rirText, setPlanText } from "./setPlan";

describe("séries por tipo no app do paciente", () => {
  it("monta '1 aquecimento · 3×8-12 · última drop-set'", () => {
    expect(setPlanText([{ type: "warmup", count: 1, reps: "12-15" }, { type: "working", count: 3, reps: "8-12" }, { type: "last", count: 1, reps: "", technique: "dropset" }])).toBe("1 aquecimento · 3×8-12 · última drop-set");
    expect(setPlanText([{ type: "working", count: 4, reps: "10" }, { type: "last", count: 1, reps: "6-8", technique: "restpause" }])).toBe("4×10 · última 6-8 rest-pause");
    expect(setPlanText([{ type: "warmup", count: 2 }, { type: "working", count: 1 }])).toBe("2 aquecimentos · 1 série");
  });
  it("plano antigo, nulo ou lixo não quebra: texto vazio", () => {
    expect(setPlanText(null)).toBe("");
    expect(setPlanText(undefined)).toBe("");
    expect(setPlanText([])).toBe("");
    expect(setPlanText("x" as never)).toBe("");
    expect(setPlanText([{ type: "outro", count: 2 }])).toBe("");
  });
  it("RIR só aparece quando existe", () => {
    expect(rirText("1-2")).toBe("RIR 1-2");
    expect(rirText(" ")).toBe("");
    expect(rirText(null)).toBe("");
  });
  it("a linha da lista mostra séries por tipo + RIR; sem set_plan, o texto de sempre", () => {
    const sets = [{ reps: 8 }, { reps: 8 }, { reps: 8 }];
    expect(exerciseLine({ sets, setPlan: "1 aquecimento · 3×8-12", rir: "1-2" })).toBe("1 aquecimento · 3×8-12 · RIR 1-2");
    expect(exerciseLine({ sets, setPlan: "3×8-12" })).toBe("3×8-12");
    expect(exerciseLine({ sets })).toBe("3 séries • 8 reps");
  });
});

describe("esforço do exercício (Quadro #3428)", () => {
  it("mostra PSE sem virar RIR", () => {
    expect(rirText("PSE 7")).toBe("PSE 7");
    expect(rirText("1-2")).toBe("RIR 1-2");
    expect(rirText("PSE ")).toBe("");
  });
});
