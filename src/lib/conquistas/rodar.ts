// Roda a fila de animações DEPOIS que o servidor respondeu e grava visto_em de cada selo/medalha que o paciente viu.
//  - uma execução por vez (claim e abertura da aba Selos não animam ao mesmo tempo);
//  - cume: "Compartilhar o cume" abre o card; selo/medalha: "Ver no passaporte"/"Ver minhas medalhas" devolvem para onde ir;
//  - dia e cume só existem na resposta do claim (não têm linha no banco), então só selo e medalha gravam visto_em.
import { markAchievementsSeen } from "@/lib/api";
import { SELO_POR_ID } from "./catalog";
import { compartilharCume } from "./cumeCard";
import { executarFila, playerCliente, type EventoConquista, type PlayerAnimacoes, type ResultadoFila } from "./queue";

export interface OpcoesRodar {
  medalhaJaAnimadaHoje: boolean;
  /** altitude total, para o card de cume */
  metrosTotais?: number;
  player?: PlayerAnimacoes;
  gravarVisto?: (chaves: string[]) => Promise<unknown>;
}
export interface ResultadoRodar extends ResultadoFila { destino: "passaporte" | "medalhas" | null }

/** Compartilha só texto (sem foto, sem dado de saúde); sem navigator.share não faz nada. */
async function compartilharTexto(title: string, text: string): Promise<void> {
  try { if (typeof navigator !== "undefined" && typeof navigator.share === "function") await navigator.share({ title, text }); } catch { /* cancelado */ }
}

let emCurso: Promise<unknown> = Promise.resolve();

export function rodarConquistas(eventos: readonly EventoConquista[], opt: OpcoesRodar): Promise<ResultadoRodar> {
  const proxima = emCurso.then(() => executar(eventos, opt), () => executar(eventos, opt));
  emCurso = proxima.catch(() => undefined);
  return proxima;
}

async function executar(eventos: readonly EventoConquista[], opt: OpcoesRodar): Promise<ResultadoRodar> {
  const base = opt.player ?? playerCliente;
  const gravar = opt.gravarVisto ?? ((k: string[]) => markAchievementsSeen(k));
  let destino: ResultadoRodar["destino"] = null;
  const player: PlayerAnimacoes = {
    ...base,
    cume: async (e) => {
      const r = (await base.cume(e)) || undefined;
      if (r && (r.acao === "compartilhar" || r.acao === "secundario")) await compartilharCume({ titulo: e.titulo, metros: e.metros, metrosTotais: opt.metrosTotais, capa: e.capa, cumeX: e.cumeX, cumeY: e.cumeY });
      return r;
    },
    selo: async (e) => {
      const r = (await base.selo(e)) || undefined;
      if (r?.acao === "passaporte") destino = "passaporte";
      else if (r?.acao === "compartilhar") await compartilharTexto("Meu selo na Vertexa", `Ganhei o selo ${SELO_POR_ID.get(e.id)?.nome ?? ""} na Vertexa.`.replace("  ", " "));
      return r;
    },
    // na animação da medalha o 2º botão é "Ver minhas medalhas" (o módulo devolve "compartilhar" ou "secundario", conforme a versão da tela)
    medalha: async (e) => { const r = (await base.medalha(e)) || undefined; if (r && (r.acao === "compartilhar" || r.acao === "secundario" || r.acao === "passaporte")) destino = "medalhas"; return r; },
  };
  const res = await executarFila(eventos, {
    medalhaJaAnimadaHoje: opt.medalhaJaAnimadaHoje, player,
    aoVer: async (e) => {
      if (e.tipo !== "selo" && e.tipo !== "medalha") return;
      try { await gravar([e.id]); } catch { /* sem rede agora: continua sem visto_em e a animação volta na próxima abertura */ }
    },
  });
  return { ...res, destino };
}
