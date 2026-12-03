// Fila de animações de conquistas. Regras do cliente (LEIA-ME):
//  - ordem: dia cumprido → cume → selo → medalha; uma por vez, com await;
//  - só anima o que o SERVIDOR confirmou e que ainda não tem visto_em;
//  - no máximo 1 animação de medalha por dia; as demais viram aviso "nova medalha no perfil";
//  - medalhas de passos ficam ocultas (flag no catálogo) até haver Apple Saúde / Health Connect.
import { MEDALHA_POR_ID, SELO_POR_ID } from "./catalog";
import { carregarConquistas, type ResultadoAnimacao } from "./loader";

export type TipoConquista = "dia" | "cume" | "selo" | "medalha";
export const ORDEM: readonly TipoConquista[] = ["dia", "cume", "selo", "medalha"];

interface Base {
  /** identifica o evento no servidor (para marcar visto_em) */
  chave: string;
  /** true só depois que o servidor confirmou a conquista */
  confirmado: boolean;
  /** quando o paciente já viu; se preenchido, não anima de novo */
  visto_em: string | null;
  /** quando aconteceu (ISO), desempata na ordem */
  em?: string;
}
export type EventoDia = Base & { tipo: "dia"; dia: number; de: number; para: number };
export type EventoCume = Base & { tipo: "cume"; titulo: string; metros: number; capa?: string; cumeX?: number; cumeY?: number };
export type EventoSelo = Base & { tipo: "selo"; id: string; data?: string };
export type EventoMedalha = Base & { tipo: "medalha"; id: string };
export type EventoConquista = EventoDia | EventoCume | EventoSelo | EventoMedalha;

export interface Plano {
  animar: EventoConquista[];
  /** medalhas que não animam hoje: mostrar aviso "nova medalha no perfil" */
  avisos: EventoMedalha[];
}

export interface OpcoesPlano {
  /** já houve animação de medalha hoje (em outra sessão): todas as medalhas viram aviso */
  medalhaJaAnimadaHoje?: boolean;
}

export const AVISO_MEDALHA = "Nova medalha no perfil";

const pendenteDeVer = (e: EventoConquista) => e.confirmado === true && !e.visto_em;

function conhecido(e: EventoConquista): boolean {
  if (e.tipo === "selo") return SELO_POR_ID.has(e.id);
  if (e.tipo === "medalha") { const m = MEDALHA_POR_ID.get(e.id); return !!m && !m.oculta; }
  return true;
}

export function planejarFila(eventos: readonly EventoConquista[], opt: OpcoesPlano = {}): Plano {
  const vistos = new Set<string>();
  const validos = eventos.filter((e) => {
    if (!pendenteDeVer(e) || !conhecido(e)) return false;
    const k = `${e.tipo}:${e.chave}`;
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
  const porData = (a: EventoConquista, b: EventoConquista) => (a.em ?? "").localeCompare(b.em ?? "");
  const grupo = (t: TipoConquista) => validos.filter((e) => e.tipo === t).sort(porData);

  const medalhas = grupo("medalha") as EventoMedalha[];
  // a medalha que anima é a de maior nível (a mais marcante); empate: a mais antiga
  const ranque = [...medalhas].sort((a, b) => (MEDALHA_POR_ID.get(b.id)!.nivel - MEDALHA_POR_ID.get(a.id)!.nivel));
  const escolhida = opt.medalhaJaAnimadaHoje ? undefined : ranque[0];
  const avisos = medalhas.filter((m) => m !== escolhida);

  const animar: EventoConquista[] = [...grupo("dia"), ...grupo("cume"), ...grupo("selo"), ...(escolhida ? [escolhida] : [])];
  return { animar, avisos };
}

export interface PlayerAnimacoes {
  dia(e: EventoDia): Promise<ResultadoAnimacao | void>;
  cume(e: EventoCume): Promise<ResultadoAnimacao | void>;
  selo(e: EventoSelo): Promise<ResultadoAnimacao | void>;
  medalha(e: EventoMedalha): Promise<ResultadoAnimacao | void>;
}

/** Player padrão: carrega o módulo do cliente sob demanda. */
export const playerCliente: PlayerAnimacoes = {
  dia: async (e) => (await carregarConquistas()).dia({ dia: e.dia, de: e.de, para: e.para }),
  cume: async (e) => (await carregarConquistas()).cume({ titulo: e.titulo, metros: e.metros, capa: e.capa, cumeX: e.cumeX, cumeY: e.cumeY }),
  selo: async (e) => (await carregarConquistas()).selo(e.id, e.data ? { data: e.data } : undefined),
  medalha: async (e) => (await carregarConquistas()).medalha(e.id),
};

export interface ResultadoFila {
  exibidos: { evento: EventoConquista; resultado: ResultadoAnimacao | void }[];
  falhas: { evento: EventoConquista; erro: unknown }[];
  avisos: EventoMedalha[];
}

export interface OpcoesExecucao extends OpcoesPlano {
  player?: PlayerAnimacoes;
  /** chamada após cada animação terminar: grave visto_em no servidor aqui */
  aoVer?: (e: EventoConquista) => void | Promise<void>;
}

/** Roda a fila: uma animação por vez (await). Falha numa animação não segura as próximas e não marca visto. */
export async function executarFila(eventos: readonly EventoConquista[], opt: OpcoesExecucao = {}): Promise<ResultadoFila> {
  const player = opt.player ?? playerCliente;
  const { animar, avisos } = planejarFila(eventos, opt);
  const exibidos: ResultadoFila["exibidos"] = [];
  const falhas: ResultadoFila["falhas"] = [];
  for (const evento of animar) {
    try {
      const resultado = await (player[evento.tipo] as (e: EventoConquista) => Promise<ResultadoAnimacao | void>)(evento);
      exibidos.push({ evento, resultado });
      await opt.aoVer?.(evento);
    } catch (erro) {
      falhas.push({ evento, erro });
    }
  }
  return { exibidos, falhas, avisos };
}
