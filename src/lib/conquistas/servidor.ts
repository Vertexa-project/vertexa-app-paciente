// Traduz o que o SERVIDOR devolveu (claim_expedition_day / my_achievements) para o que a UI e a fila de animações usam.
// Puro: sem rede, sem DOM.
import type { AchievementRow, ClaimEvent, ClaimResult, MyAchievements } from "@/lib/api";
import { MEDALHA_POR_ID, MEDALHAS_VISIVEIS, SELO_POR_ID, SELOS } from "./catalog";
import type { EventoConquista } from "./queue";

/** Capas SEM bandeira que o cliente entregou (só a do Natal por enquanto) e a posição do cume na arte. */
export const CAPAS: Record<string, { capa: string; cumeX: number; cumeY: number }> = {
  natal: { capa: "/conquistas/capas/natal.jpg", cumeX: 0.4875, cumeY: 0.33 },
};

const diaISO = (iso: string) => /^(\d{4}-\d{2}-\d{2})/.exec(iso)?.[1];

/** id → data (ISO) dos selos e das medalhas conquistados; só ids do catálogo e medalhas visíveis (passos ficam ocultas). */
export function mapasConquistados(items: readonly AchievementRow[]): { selos: Record<string, string>; medalhas: Record<string, string> } {
  const selos: Record<string, string> = {}; const medalhas: Record<string, string> = {};
  for (const i of items) {
    const d = diaISO(i.conquistado_em);
    if (!d) continue;
    if (i.kind === "selo" && SELO_POR_ID.has(i.key)) selos[i.key] = d;
    if (i.kind === "medalha" && MEDALHA_POR_ID.get(i.key)?.oculta === false) medalhas[i.key] = d;
  }
  return { selos, medalhas };
}

export interface ResumoConquistas { selosGanhos: number; selosTotal: number; medalhasGanhas: number; medalhasTotal: number; ultimosSelos: string[]; novas: number }

/** Contagens do Perfil / da aba Selos. Medalha oculta (passos) nunca entra na conta. */
export function resumir(items: readonly AchievementRow[]): ResumoConquistas {
  const { selos, medalhas } = mapasConquistados(items);
  const ordem = items.filter((i) => i.kind === "selo" && selos[i.key]).sort((a, b) => b.conquistado_em.localeCompare(a.conquistado_em) || a.key.localeCompare(b.key));
  return {
    selosGanhos: Object.keys(selos).length, selosTotal: SELOS.length,
    medalhasGanhas: MEDALHAS_VISIVEIS.filter((m) => medalhas[m.id]).length, medalhasTotal: MEDALHAS_VISIVEIS.length,
    ultimosSelos: ordem.slice(0, 4).map((i) => i.key),
    novas: items.filter((i) => !i.visto_em && ((i.kind === "selo" && selos[i.key]) || (i.kind === "medalha" && medalhas[i.key]))).length,
  };
}

/** Eventos do claim → fila. O servidor já confirmou, então confirmado = true; ainda não vistos. */
export function eventosDoClaim(r: Pick<ClaimResult, "events" | "altitude_to">, chaveDia: string): EventoConquista[] {
  const out: EventoConquista[] = [];
  for (const e of (r.events ?? []) as ClaimEvent[]) {
    const base = { confirmado: true, visto_em: null } as const;
    if (e.tipo === "dia") out.push({ ...base, tipo: "dia", chave: `dia:${chaveDia}`, dia: e.dia, de: e.de, para: e.para });
    else if (e.tipo === "cume") { const c = CAPAS[e.slug]; out.push({ ...base, tipo: "cume", chave: `cume:${e.slug}:${chaveDia}`, titulo: e.titulo, metros: e.metros, capa: c?.capa ?? e.capa ?? undefined, cumeX: c?.cumeX ?? 0.5, cumeY: c?.cumeY ?? 0.3 }); }
    else if (e.tipo === "selo") out.push({ ...base, tipo: "selo", chave: e.id, id: e.id, data: e.data });
    else if (e.tipo === "medalha") out.push({ ...base, tipo: "medalha", chave: e.id, id: e.id });
  }
  return out;
}

/** Conquistas gravadas e ainda não vistas (ex.: medalha que ficou de aviso, ou animação interrompida) → fila. */
export function eventosPendentes(items: readonly AchievementRow[]): EventoConquista[] {
  const out: EventoConquista[] = [];
  for (const i of items) {
    if (i.visto_em) continue;
    const base = { confirmado: true, visto_em: null, chave: i.key, em: i.conquistado_em } as const;
    if (i.kind === "selo") out.push({ ...base, tipo: "selo", id: i.key, data: diaISO(i.conquistado_em) });
    else out.push({ ...base, tipo: "medalha", id: i.key });
  }
  return out;
}

/** progresso só das medalhas visíveis (a barra das que faltam) */
export function progressoVisivel(p: MyAchievements["progress"]): Record<string, [number, number]> {
  const out: Record<string, [number, number]> = {};
  for (const [id, v] of Object.entries(p ?? {})) {
    const m = MEDALHA_POR_ID.get(id);
    if (m && !m.oculta && Array.isArray(v) && v.length === 2) out[id] = [Number(v[0]), Number(v[1])];
  }
  return out;
}
