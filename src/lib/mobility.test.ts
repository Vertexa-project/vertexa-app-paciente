import { describe, expect, it } from "vitest";
import { contextFromParam, draftProblem, mobilityErrorMessage, regionLabel, sessionsDoneText, weekProgressText } from "./mobility";

const ok = { regions: ["quadril" as const], duration: 10, difficulty: 4, exerciseIds: [] as string[] };

describe("mobilidade (app)", () => {
  it("rascunho válido não tem problema; cada campo obrigatório acusa o seu", () => {
    expect(draftProblem(ok)).toBeNull();
    expect(draftProblem({ ...ok, regions: [] })).toMatch(/região/);
    expect(draftProblem({ ...ok, duration: null })).toMatch(/duração/);
    expect(draftProblem({ ...ok, duration: 0 })).toMatch(/duração/);
    expect(draftProblem({ ...ok, duration: 181 })).toMatch(/duração/);
    expect(draftProblem({ ...ok, difficulty: null })).toMatch(/dificuldade/);
  });
  it("dificuldade 0 vale (escala 0 a 10)", () => {
    expect(draftProblem({ ...ok, difficulty: 0 })).toBeNull();
    expect(draftProblem({ ...ok, difficulty: 10 })).toBeNull();
  });
  it("mais de 12 exercícios não passa", () => {
    expect(draftProblem({ ...ok, exerciseIds: Array.from({ length: 13 }, (_, i) => `e${i}`) })).toMatch(/12/);
  });
  it("sem meta mostra 'Sem meta', nunca 0%", () => {
    expect(weekProgressText({ done: 0, goal: null })).toBe("Sem meta");
    expect(weekProgressText({ done: 2, goal: null })).toBe("Sem meta");
    expect(weekProgressText({ done: 1, goal: 3 })).toBe("1 de 3 sessões");
    expect(weekProgressText({ done: 0, goal: 1 })).toBe("0 de 1 sessão");
  });
  it("texto de sessões da semana", () => {
    expect(sessionsDoneText(0)).toBe("Nenhuma sessão esta semana");
    expect(sessionsDoneText(1)).toBe("1 sessão esta semana");
    expect(sessionsDoneText(3)).toBe("3 sessões esta semana");
  });
  it("contexto vem da URL e cai em independente", () => {
    expect(contextFromParam("final")).toBe("final");
    expect(contextFromParam("aquecimento")).toBe("aquecimento");
    expect(contextFromParam("x")).toBe("independente");
    expect(contextFromParam(null)).toBe("independente");
  });
  it("mensagens por hint e rótulo de região", () => {
    expect(mobilityErrorMessage({ hint: "CLINIC_INACTIVE" })).toMatch(/pausado/);
    expect(mobilityErrorMessage(new Error("x"))).toMatch(/Tente de novo/);
    expect(regionLabel("coluna_toracica")).toBe("Coluna torácica");
  });
});
