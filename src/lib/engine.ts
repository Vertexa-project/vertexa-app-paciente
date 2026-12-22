// Motor de dados único (Quadro #3428, C04): os números vêm prontos das mesmas funções do painel e dos PDFs. Puro.
export interface CurrentWeight {
  /** Peso atual: pesagem validada mais recente (app, bio ou consulta); sem nenhuma, o do cadastro. */
  kg: number | null;
  startKg: number | null;
}

export type AdherenceArea = "treino" | "cardio" | "dieta" | "suplementos" | "remedios";
export interface AdherenceAreaRow {
  area: AdherenceArea;
  previsto: number;
  feito: number;
  unidade: string;
  dias_periodo: number;
  dias_com_registro: number;
  /** 0 a 100; null = sem plano ou sem registro (nunca vira 0%). */
  percentual: number | null;
}

export const AREA_LABEL: Record<AdherenceArea, string> = { treino: "Treino", cardio: "Cardio", dieta: "Dieta", suplementos: "Suplementos", remedios: "Remédios" };
export const NOT_RECORDED = "não registrado";
export const adherenceValue = (r: Pick<AdherenceAreaRow, "percentual">): string => (r.percentual == null ? NOT_RECORDED : `${r.percentual}%`);
export function adherenceDetail(r: AdherenceAreaRow): string {
  if (!(r.previsto > 0)) return "sem previsão no plano";
  return `${r.feito} de ${r.previsto} ${r.unidade} · registro em ${r.dias_com_registro} de ${r.dias_periodo} ${r.dias_periodo === 1 ? "dia" : "dias"}`;
}

/** Peso sem a unidade, com vírgula (para o número grande com "kg" ao lado e o rótulo da barra). */
export const n1 = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
export const kgText = (n: number | null): string => (n == null ? "--" : `${n1(n)}kg`);
/** Variação desde o início, com o sinal certo ("-4,5kg", "+1kg"); "--" sem os dois pesos. */
export function weightChange(w: CurrentWeight | null | undefined): string {
  if (w?.kg == null || w.startKg == null) return "--";
  const d = Math.round((w.kg - w.startKg) * 10) / 10;
  return `${d > 0 ? "+" : ""}${n1(d)}kg`;
}
/** "calculado em dd/mm/aaaa" do VRI; null sem data. */
export function vriDateText(calculatedAt: string | null | undefined): string | null {
  const d = calculatedAt ? new Date(calculatedAt) : null;
  return d && !Number.isNaN(d.getTime()) ? `calculado em ${d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : null;
}
export const weekRate = (pct: number | null | undefined): string => (pct == null ? NOT_RECORDED : `${pct}%`);
