import { describe, expect, it } from "vitest";
import { MS_PATHS } from "@/components/icons/msPaths";
import { bodyProblem, MURAL_MAX_CHARS, muralErrorMessage, REACTIONS, REPORT_REASONS, reactionOf, timeAgo } from "./mural";

describe("mural (puro)", () => {
  it("reações: 3 tipos fixos, com ícone Material Symbols (nunca emoji)", () => {
    expect(REACTIONS.map((r) => r.kind)).toEqual(["forca", "aplauso", "coracao"]);
    for (const r of REACTIONS) { expect(MS_PATHS[r.icon]).toBeTruthy(); expect(r.icon).toMatch(/^[a-z_]+$/); }
  });
  it("motivos de denúncia: os 4 que o servidor aceita", () => { expect(REPORT_REASONS.map((r) => r.reason)).toEqual(["ofensivo", "spam", "dado_pessoal", "outro"]); });
  it("reactionOf devolve zerado quando o tipo não vem", () => { expect(reactionOf([], "forca")).toEqual({ kind: "forca", count: 0, mine: false }); expect(reactionOf([{ kind: "forca", count: 2, mine: true }], "forca").count).toBe(2); });
  it("bodyProblem: vazio e acima de 500 são recusados; 500 passa", () => {
    expect(bodyProblem("   ")).toMatch(/Escreva/);
    expect(bodyProblem("a".repeat(MURAL_MAX_CHARS + 1))).toMatch(/500/);
    expect(bodyProblem("a".repeat(MURAL_MAX_CHARS))).toBeNull();
    expect(MURAL_MAX_CHARS).toBe(500);
  });
  it("timeAgo", () => {
    const now = new Date("2026-12-03T15:00:00Z").getTime();
    expect(timeAgo("2026-12-03T14:59:40Z", now)).toBe("agora");
    expect(timeAgo("2026-12-03T14:55:00Z", now)).toBe("há 5 min");
    expect(timeAgo("2026-12-03T12:00:00Z", now)).toBe("há 3 h");
    expect(timeAgo("2026-12-02T12:00:00Z", now)).toBe("ontem");
    expect(timeAgo("2026-11-20T12:00:00Z", now)).toBe("20/11");
    expect(timeAgo("lixo", now)).toBe("");
  });
  it("mensagens de erro por hint", () => {
    expect(muralErrorMessage({ hint: "BODY_PII" })).toMatch(/telefone, e-mail ou link/);
    expect(muralErrorMessage({ hint: "RATE_LIMIT" })).toMatch(/Espere um minuto/);
    expect(muralErrorMessage({ hint: "CORDADA_CLOSED" })).toMatch(/só para leitura/);
    expect(muralErrorMessage({ hint: "POST_NOT_FOUND" })).toMatch(/não está mais disponível/);
    expect(muralErrorMessage(new Error("x"))).toMatch(/Tente de novo/);
  });
});
