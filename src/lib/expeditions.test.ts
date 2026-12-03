import { describe, expect, it } from "vitest";
import type { ExpeditionCatalogItem } from "@/lib/api/expeditions";
import { CATALOG_FILTERS, EXP_LEVELS, canJoin, joinModes, filterCatalog, fmtM, groupCatalog, joinErrorMessage, levelFor, mountainPoint, nextLevelText, progressFraction, statusBadge, tasksMissing } from "./expeditions";

const item = (o: Partial<ExpeditionCatalogItem>): ExpeditionCatalogItem => ({
  id: "x", slug: "x", title: "Expedição X", kind: "sempre", duration_days: 21, goal_meters: 2100, mode: "ambos", window_start: null, window_end: null,
  season_label: null, description: null, cover_url: null, from_clinic: false, status: "aberta", joined: false, climbing: 0, ...o,
});

describe("níveis (mesmos limiares do servidor)", () => {
  it.each([
    [0, "Base"], [299, "Base"], [300, "Acampamento 1"], [999, "Acampamento 1"], [1000, "Acampamento 2"], [1840, "Acampamento 2"], [1999, "Acampamento 2"],
    [2000, "Acampamento 3"], [3999, "Acampamento 3"], [4000, "Acampamento 4"], [6000, "Acampamento 5"], [8847, "Acampamento 5"], [8848, "Cume"], [20000, "Cume"],
  ])("%i m = %s", (alt, name) => { expect(levelFor(alt).name).toBe(name); });
  it("os 7 níveis e o piso de cada um", () => { expect(EXP_LEVELS.map((l) => l.floor)).toEqual([0, 300, 1000, 2000, 4000, 6000, 8848]); });
  it("1.840 m: faltam 160 m para o Acampamento 3", () => {
    const l = levelFor(1840);
    expect(l.remaining).toBe(160); expect(l.nextName).toBe("Acampamento 3"); expect(nextLevelText(1840)).toBe("160 m para o Acampamento 3");
    expect(l.progress).toBeCloseTo(0.84, 2);
  });
  it("no Cume não há próximo nível", () => { expect(levelFor(8848).nextName).toBeNull(); expect(nextLevelText(9000)).toBe("Você chegou ao Cume"); expect(levelFor(8848).progress).toBe(1); });
  it("valor inválido ou negativo cai em Base", () => { expect(levelFor(-50).name).toBe("Base"); expect(levelFor(NaN).name).toBe("Base"); });
});

describe("formatação e progresso", () => {
  it("metros em pt-BR com separador de milhar", () => { expect(fmtM(1840)).toBe("1.840 m"); expect(fmtM(0)).toBe("0 m"); expect(fmtM(8848)).toBe("8.848 m"); });
  it("fração da meta fica entre 0 e 1", () => { expect(progressFraction(700, 2400)).toBeCloseTo(0.2917, 3); expect(progressFraction(5000, 2400)).toBe(1); expect(progressFraction(10, 0)).toBe(0); expect(progressFraction(-5, 100)).toBe(0); });
  it("faltam tarefas = metade do previsto arredondada para cima", () => { expect(tasksMissing(6, 0)).toBe(3); expect(tasksMissing(6, 3)).toBe(0); expect(tasksMissing(5, 2)).toBe(1); expect(tasksMissing(2, 1)).toBe(0); expect(tasksMissing(0, 0)).toBe(0); });
});

describe("montanha", () => {
  it("0 começa na base, 1 termina na bandeira e o caminho sobe", () => {
    const a = mountainPoint(0), b = mountainPoint(1), m = mountainPoint(0.5);
    expect(a.x).toBeLessThan(m.x); expect(m.x).toBeLessThan(b.x); expect(b.y).toBeLessThan(a.y);
    expect(mountainPoint(-3)).toEqual(a); expect(mountainPoint(7)).toEqual(b);
  });
});

describe("catálogo", () => {
  const cat = [item({ id: "natal", kind: "temporada", status: "aberta", window_start: "2026-12-01", mode: "ambos" }), item({ id: "ano", kind: "temporada", status: "em_breve", window_start: "2027-01-01" }),
    item({ id: "t7", kind: "sempre", duration_days: 7, mode: "solo" }), item({ id: "maes", kind: "temporada", status: "em_breve", mode: "cordada", window_start: "2027-05-01" }),
    item({ id: "cc", kind: "coletiva", mode: "cordada" }), item({ id: "cl", kind: "clinica", from_clinic: true, status: "aberta", window_start: "2026-12-01" })];
  it("filtros", () => {
    expect(filterCatalog(cat, "todas")).toHaveLength(6);
    expect(filterCatalog(cat, "clinica").map((e) => e.id)).toEqual(["cl"]);
    expect(filterCatalog(cat, "solo").map((e) => e.id)).not.toContain("maes");
    expect(filterCatalog(cat, "cordada").map((e) => e.id)).not.toContain("t7");
    expect(filterCatalog(cat, "7dias").map((e) => e.id)).toEqual(["t7"]);
    expect(CATALOG_FILTERS.map((f) => f.label)).toEqual(["Todas", "Da clínica", "Solo", "Em cordada", "7 dias"]);
  });
  it("faixas: destaque aberta, próximas em breve, sempre disponíveis (inclui coletiva)", () => {
    const g = groupCatalog(cat);
    expect(g.featured?.id).toBe("natal"); expect(g.openNow.map((e) => e.id)).toEqual(["cl"]); expect(g.upcoming.map((e) => e.id)).toEqual(["ano", "maes"]); expect(g.always.map((e) => e.id)).toEqual(["t7", "cc"]);
  });
  it("selo: começa amanhã / começa em / em cordada / aberta", () => {
    expect(statusBadge(item({ status: "em_breve", window_start: "2026-12-04" }), "2026-12-03")).toBe("Começa amanhã");
    expect(statusBadge(item({ status: "em_breve", window_start: "2027-01-01" }), "2026-12-03")).toBe("Começa em 01/01");
    expect(statusBadge(item({ mode: "cordada" }), "2026-12-03")).toBe("Em cordada");
    expect(statusBadge(item({ window_start: "2026-12-01" }), "2026-12-03")).toBe("Aberta");
    expect(statusBadge(item({}), "2026-12-03")).toBeNull();
  });
  it("entra em expedição aberta que ainda não subiu (solo e/ou cordada, conforme o modo)", () => {
    expect(canJoin(item({}))).toBe(true); expect(canJoin(item({ mode: "cordada" }))).toBe(true); expect(canJoin(item({ status: "em_breve" }))).toBe(false); expect(canJoin(item({ joined: true }))).toBe(false);
    expect(joinModes(item({ mode: "solo" }))).toEqual({ solo: true, cordada: false });
    expect(joinModes(item({ mode: "cordada" }))).toEqual({ solo: false, cordada: true });
    expect(joinModes(item({ mode: "ambos" }))).toEqual({ solo: true, cordada: true });
  });
  it("recusas do servidor viram texto amigável", () => {
    expect(joinErrorMessage({ hint: "OTHER_CLINIC" })).toContain("outra clínica");
    expect(joinErrorMessage({ hint: "EXPEDITIONS_OFF" })).toContain("não estão ativas");
    expect(joinErrorMessage(new Error("x"))).toContain("Tente de novo");
  });
});
