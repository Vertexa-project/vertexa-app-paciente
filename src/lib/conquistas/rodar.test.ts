import { describe, expect, it, vi } from "vitest";
import type { EventoConquista, PlayerAnimacoes } from "./queue";

const cume = vi.hoisted(() => vi.fn(async () => "ok"));
vi.mock("./cumeCard", () => ({ compartilharCume: cume }));
vi.mock("@/lib/api", () => ({ markAchievementsSeen: vi.fn(async () => []) }));
const { rodarConquistas } = await import("./rodar");

const b = { confirmado: true, visto_em: null };
const eventos: EventoConquista[] = [
  { ...b, tipo: "medalha", chave: "sequencia-7", id: "sequencia-7" }, { ...b, tipo: "selo", chave: "exp-natal", id: "exp-natal", data: "2026-12-24" },
  { ...b, tipo: "dia", chave: "d", dia: 7, de: 600, para: 700 }, { ...b, tipo: "cume", chave: "c", titulo: "Expedição Natal", metros: 2400 },
];
const player = (acoes: Partial<Record<string, string>> = {}, log: string[] = []): PlayerAnimacoes => ({
  dia: async () => { log.push("dia"); }, cume: async () => { log.push("cume"); return { acao: acoes.cume }; },
  selo: async () => { log.push("selo"); return { acao: acoes.selo }; }, medalha: async () => { log.push("medalha"); return { acao: acoes.medalha }; },
});

describe("rodarConquistas", () => {
  it("só grava visto_em de selo e medalha, depois de cada animação, nunca de dia/cume", async () => {
    const gravar = vi.fn(async () => undefined); const log: string[] = [];
    await rodarConquistas(eventos, { medalhaJaAnimadaHoje: false, player: player({}, log), gravarVisto: gravar });
    expect(log).toEqual(["dia", "cume", "selo", "medalha"]);
    expect(gravar.mock.calls.map((c) => (c as unknown as string[][])[0])).toEqual([["exp-natal"], ["sequencia-7"]]);
  });
  it("medalha já animada hoje: não anima a medalha, não grava visto e devolve o aviso", async () => {
    const gravar = vi.fn(async () => undefined); const log: string[] = [];
    const r = await rodarConquistas(eventos, { medalhaJaAnimadaHoje: true, player: player({}, log), gravarVisto: gravar });
    expect(log).toEqual(["dia", "cume", "selo"]); expect(r.avisos.map((a) => a.id)).toEqual(["sequencia-7"]);
    expect(gravar).toHaveBeenCalledTimes(1);
  });
  it("falha ao gravar visto_em não derruba a fila", async () => {
    const r = await rodarConquistas(eventos, { medalhaJaAnimadaHoje: false, player: player(), gravarVisto: vi.fn(async () => { throw new Error("offline"); }) });
    expect(r.exibidos).toHaveLength(4); expect(r.falhas).toHaveLength(0);
  });
  it("'Compartilhar o cume' abre o card; 'Ver no passaporte' e 'Ver minhas medalhas' devolvem o destino", async () => {
    cume.mockClear();
    await rodarConquistas([eventos[3]], { medalhaJaAnimadaHoje: false, metrosTotais: 8000, player: player({ cume: "secundario" }), gravarVisto: vi.fn() });
    expect(cume).toHaveBeenCalledWith(expect.objectContaining({ titulo: "Expedição Natal", metros: 2400, metrosTotais: 8000 }));
    expect((await rodarConquistas([eventos[1]], { medalhaJaAnimadaHoje: false, player: player({ selo: "passaporte" }), gravarVisto: vi.fn() })).destino).toBe("passaporte");
    expect((await rodarConquistas([eventos[0]], { medalhaJaAnimadaHoje: false, player: player({ medalha: "compartilhar" }), gravarVisto: vi.fn() })).destino).toBe("medalhas");
  });
  it("duas chamadas ao mesmo tempo rodam uma depois da outra (nunca animações sobrepostas)", async () => {
    const log: string[] = []; let solta!: () => void;
    const lento: PlayerAnimacoes = { ...player({}, log), selo: () => new Promise((res) => { log.push("selo:inicio"); solta = () => { log.push("selo:fim"); res({}); }; }) };
    const a = rodarConquistas([eventos[1]], { medalhaJaAnimadaHoje: false, player: lento, gravarVisto: vi.fn() });
    const b2 = rodarConquistas([eventos[2]], { medalhaJaAnimadaHoje: false, player: lento, gravarVisto: vi.fn() });
    await new Promise((r) => setTimeout(r, 10));
    expect(log).toEqual(["selo:inicio"]); solta(); await Promise.all([a, b2]);
    expect(log).toEqual(["selo:inicio", "selo:fim", "dia"]);
  });
});
