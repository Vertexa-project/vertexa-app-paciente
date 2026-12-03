// Entradas dos componentes de conquistas: só ids do catálogo e datas ISO válidas passam para o módulo do cliente.
import { MEDALHA_POR_ID, SELO_POR_ID } from "./catalog";

const ISO = /^\d{4}-\d{2}-\d{2}(?:[T ][\d:.]+(?:Z|[+-]\d{2}:?\d{2})?)?$/;

export function limparDatas(src: Record<string, string>, conhecido: (id: string) => boolean): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, d] of Object.entries(src ?? {})) if (conhecido(id) && typeof d === "string" && ISO.test(d)) out[id] = d;
  return out;
}
export const limparSelos = (s: Record<string, string>) => limparDatas(s, (id) => SELO_POR_ID.has(id));
export const limparMedalhas = (m: Record<string, string>) => limparDatas(m, (id) => MEDALHA_POR_ID.has(id) && !MEDALHA_POR_ID.get(id)!.oculta);

/** "2026-12-24[T…]" → "24/12/2026" sem passar por fuso (usa só a parte da data). */
export function dataBR(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

export function pct(atual: number, total: number): number {
  if (!(total > 0) || !(atual > 0)) return 0;
  return Math.min(100, Math.round((atual / total) * 100));
}
