import { describe, expect, it } from "vitest";
import { cumeCardTextos } from "./cumeCard";

describe("cumeCardTextos", () => {
  it("monta dia, metros e rodapé; sem peso, nome ou foto", () => {
    const t = cumeCardTextos({ titulo: "Expedição Natal", metros: 800, dia: 7, diasSeguidos: 7, metrosTotais: 3100 });
    expect(t.eyebrow).toBe("EXPEDIÇÃO NATAL");
    expect(t.titulo).toEqual(["Dia 7.", "800 m acima."]);
    expect(t.stats.map((s) => s.label)).toEqual(["dias seguidos", "de altitude no total"]);
    expect(JSON.stringify(t).toLowerCase()).not.toMatch(/peso|kg|foto/);
  });
  it("sem dia e com 1 dia seguido", () => {
    const t = cumeCardTextos({ titulo: "X", metros: 2400, diasSeguidos: 1 });
    expect(t.titulo).toEqual(["2.400 m acima."]);
    expect(t.stats[0]).toEqual({ value: "1", label: "dia seguido" });
  });
});
