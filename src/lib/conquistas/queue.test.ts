import { describe, expect, it } from "vitest";
import { MEDALHAS, SELOS, MEDALHAS_VISIVEIS } from "./catalog";
import { executarFila, planejarFila, type EventoConquista, type PlayerAnimacoes } from "./queue";

const base = { confirmado: true, visto_em: null };
const dia: EventoConquista = { ...base, tipo: "dia", chave: "d1", dia: 8, de: 700, para: 800 };
const cume: EventoConquista = { ...base, tipo: "cume", chave: "c1", titulo: "Expedição Natal", metros: 2400 };
const selo: EventoConquista = { ...base, tipo: "selo", chave: "s1", id: "exp-natal", data: "2026-12-24" };
const med = (id: string, chave = id, em = "2026-12-01"): EventoConquista => ({ ...base, tipo: "medalha", chave, id, em });

describe("catálogo", () => {
  it("tem 24 medalhas, 23 selos (17 expedição + 6 marco) e 4 de passos e distância ocultas", () => {
    expect(MEDALHAS).toHaveLength(24);
    expect(SELOS).toHaveLength(23);
    expect(SELOS.filter((s) => s.tipo === "EXPEDIÇÃO")).toHaveLength(17);
    expect(SELOS.filter((s) => s.tipo === "MARCO")).toHaveLength(6);
    expect(MEDALHAS.filter((m) => m.oculta).map((m) => m.id).sort()).toEqual(["maratona", "milhao-de-passos", "passos-10k", "semana-10k"]);
    expect(MEDALHAS_VISIVEIS).toHaveLength(20);
  });
});

describe("planejarFila", () => {
  it("ordena dia → cume → selo → medalha, independente da ordem de chegada", () => {
    const p = planejarFila([med("sequencia-7"), selo, cume, dia]);
    expect(p.animar.map((e) => e.tipo)).toEqual(["dia", "cume", "selo", "medalha"]);
  });
  it("só anima o confirmado pelo servidor e ainda sem visto_em", () => {
    const p = planejarFila([
      { ...dia, confirmado: false },
      { ...cume, visto_em: "2026-12-03T10:00:00Z" },
      selo,
    ]);
    expect(p.animar).toEqual([selo]);
  });
  it("no máximo 1 medalha animada; as outras viram aviso", () => {
    const p = planejarFila([med("sequencia-7"), med("escalada-25"), med("agua-em-dia")]);
    expect(p.animar.filter((e) => e.tipo === "medalha")).toHaveLength(1);
    expect((p.animar[0] as { id: string }).id).toBe("escalada-25"); // maior nível
    expect(p.avisos.map((a) => a.id).sort()).toEqual(["agua-em-dia", "sequencia-7"]);
  });
  it("já animou medalha hoje: todas viram aviso", () => {
    const p = planejarFila([med("sequencia-7")], { medalhaJaAnimadaHoje: true });
    expect(p.animar).toEqual([]);
    expect(p.avisos).toHaveLength(1);
  });
  it("medalhas de passos ficam ocultas: nem animam nem avisam", () => {
    const p = planejarFila([med("passos-10k"), med("semana-10k"), med("milhao-de-passos")]);
    expect(p).toEqual({ animar: [], avisos: [] });
  });
  it("ignora id desconhecido e evento repetido", () => {
    const p = planejarFila([med("nao-existe"), { ...selo, id: "exp-fantasma" }, selo, selo]);
    expect(p.animar).toEqual([selo]);
  });
  it("vários selos mantêm a ordem por data", () => {
    const a = { ...selo, chave: "a", id: "exp-verao", em: "2026-02-01" } as EventoConquista;
    const b = { ...selo, chave: "b", id: "exp-carnaval", em: "2026-01-01" } as EventoConquista;
    expect(planejarFila([a, b]).animar.map((e) => e.chave)).toEqual(["b", "a"]);
  });
});

describe("executarFila", () => {
  function playerGravando() {
    const log: string[] = [];
    let emAndamento = 0, maxSimultaneas = 0;
    const roda = (nome: string) => async (e: { chave: string }) => {
      emAndamento++; maxSimultaneas = Math.max(maxSimultaneas, emAndamento);
      log.push(`ini:${nome}:${e.chave}`);
      await new Promise((r) => setTimeout(r, 5));
      log.push(`fim:${nome}:${e.chave}`);
      emAndamento--;
    };
    const player: PlayerAnimacoes = { dia: roda("dia"), cume: roda("cume"), selo: roda("selo"), medalha: roda("medalha") };
    return { player, log, max: () => maxSimultaneas };
  }

  it("roda uma por vez, na ordem, e marca visto após cada uma", async () => {
    const { player, log, max } = playerGravando();
    const vistos: string[] = [];
    const r = await executarFila([med("sequencia-7"), selo, dia, cume], { player, aoVer: (e) => { vistos.push(e.chave); } });
    expect(max()).toBe(1);
    expect(log.filter((l) => l.startsWith("ini")).map((l) => l.split(":")[1])).toEqual(["dia", "cume", "selo", "medalha"]);
    expect(vistos).toEqual(["d1", "c1", "s1", "sequencia-7"]);
    expect(r.falhas).toEqual([]);
  });
  it("falha numa animação não marca visto e não segura as seguintes", async () => {
    const { player } = playerGravando();
    player.cume = async () => { throw new Error("falhou"); };
    const vistos: string[] = [];
    const r = await executarFila([dia, cume, selo], { player, aoVer: (e) => { vistos.push(e.chave); } });
    expect(vistos).toEqual(["d1", "s1"]);
    expect(r.falhas.map((f) => f.evento.chave)).toEqual(["c1"]);
  });
  it("devolve o resultado do botão tocado", async () => {
    const { player } = playerGravando();
    player.cume = async () => ({ acao: "compartilhar" });
    const r = await executarFila([cume], { player });
    expect(r.exibidos[0].resultado).toEqual({ acao: "compartilhar" });
  });
});
