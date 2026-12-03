import { describe, expect, it } from "vitest";
import type { AchievementRow } from "@/lib/api";
import { eventosDoClaim, eventosPendentes, mapasConquistados, progressoVisivel, resumir } from "./servidor";
import { planejarFila } from "./queue";

const row = (kind: "selo" | "medalha", key: string, em: string, visto: string | null = null, nivel = kind === "selo" ? 0 : 1): AchievementRow => ({ kind, key, nivel, bonus_meters: 0, conquistado_em: em, visto_em: visto });

describe("mapasConquistados / resumir", () => {
  const items = [row("selo", "exp-natal", "2026-12-24T12:00:00+00:00"), row("selo", "selo-fantasma", "2026-12-24T12:00:00Z"), row("medalha", "sequencia-7", "2026-12-03T09:00:00Z", "2026-12-03T10:00:00Z"),
    row("medalha", "passos-10k", "2026-12-03T09:00:00Z"), row("selo", "marco-everest", "2026-12-25T00:00:00Z")];
  it("só ids do catálogo, com a data (dia) ISO", () => {
    const m = mapasConquistados(items);
    expect(m.selos).toEqual({ "exp-natal": "2026-12-24", "marco-everest": "2026-12-25" });
    expect(m.medalhas).toEqual({ "sequencia-7": "2026-12-03" });   // medalha de passos (oculta) não entra
  });
  it("resumo: medalha oculta fora da conta, selos mais recentes primeiro, novas = ainda sem visto", () => {
    const r = resumir(items);
    expect(r).toMatchObject({ selosGanhos: 2, selosTotal: 23, medalhasGanhas: 1, medalhasTotal: 21, ultimosSelos: ["marco-everest", "exp-natal"], novas: 2 });
  });
  it("vazio", () => { expect(resumir([])).toMatchObject({ selosGanhos: 0, medalhasGanhas: 0, ultimosSelos: [], novas: 0 }); });
});

describe("eventosDoClaim", () => {
  const r = { altitude_to: 800, events: [
    { tipo: "dia", dia: 7, de: 600, para: 700 }, { tipo: "cume", titulo: "Expedição Natal", slug: "natal", metros: 2400, capa: "/expeditions/natal.webp" },
    { tipo: "selo", id: "exp-natal", data: "2026-12-24" }, { tipo: "medalha", id: "sequencia-7", nivel: 1, bonus_meters: 100 },
  ] } as const;
  it("traduz cada evento do servidor como confirmado e não visto, e a fila mantém dia → cume → selo → medalha", () => {
    const ev = eventosDoClaim(r as never, "2026-12-24");
    expect(ev.every((e) => e.confirmado && e.visto_em === null)).toBe(true);
    expect(planejarFila([...ev].reverse()).animar.map((e) => e.tipo)).toEqual(["dia", "cume", "selo", "medalha"]);
  });
  it("cume do Natal leva a capa sem bandeira do cliente; outra expedição fica sem capa", () => {
    const natal = eventosDoClaim(r as never, "d").find((e) => e.tipo === "cume");
    expect(natal).toMatchObject({ capa: "/conquistas/capas/natal.jpg", cumeX: 0.4875, cumeY: 0.33 });
    const outra = eventosDoClaim({ altitude_to: 1, events: [{ tipo: "cume", titulo: "Hábito 21", slug: "habito-21", metros: 2100, capa: null }] } as never, "d")[0];
    expect(outra).toMatchObject({ tipo: "cume", capa: undefined });
  });
  it("cume sem capa própria usa a capa da expedição vinda do servidor (nunca 'undefined' no endereço)", () => {
    const e = eventosDoClaim({ altitude_to: 1, events: [{ tipo: "cume", titulo: "Primeira Trilha", slug: "primeira-trilha", metros: 700, capa: "/expeditions/primeira-trilha.webp" }] } as never, "d")[0];
    expect(e).toMatchObject({ tipo: "cume", capa: "/expeditions/primeira-trilha.webp", cumeX: 0.5, cumeY: 0.3 });
  });
  it("sem eventos: fila vazia", () => { expect(eventosDoClaim({ altitude_to: 0 } as never, "d")).toEqual([]); });
});

describe("eventosPendentes", () => {
  it("só o que ainda não tem visto_em; selo leva a data do carimbo", () => {
    const ev = eventosPendentes([row("selo", "exp-natal", "2026-12-24T03:00:00Z"), row("medalha", "sequencia-7", "2026-12-03T09:00:00Z", "2026-12-03T10:00:00Z"), row("medalha", "sequencia-30", "2026-12-03T09:00:00Z")]);
    expect(ev).toHaveLength(2);
    expect(ev[0]).toMatchObject({ tipo: "selo", id: "exp-natal", data: "2026-12-24" });
    expect(ev[1]).toMatchObject({ tipo: "medalha", id: "sequencia-30" });
  });
});

describe("progressoVisivel", () => {
  it("descarta medalha oculta e formato inválido", () => {
    expect(progressoVisivel({ "escalada-5": [1, 5], "passos-10k": [3, 10], "sequencia-7": [7] as never })).toEqual({ "escalada-5": [1, 5] });
  });
});
