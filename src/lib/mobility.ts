// Mobilidade como modalidade acompanhada (Quadro #2055, Entrega 1). PURO: listas, rótulos, validação do rascunho e texto de progresso.
// As regras (região, 1 a 180 min, dificuldade 0 a 10, só exercício de mobilidade, 7 dias de prazo) são do SERVIDOR (log_mobility_session); aqui só se avisa antes.
// Nada aqui infere ganho de amplitude: só o que a pessoa registrou.
import type { MsIconName } from "@/components/icons/msPaths";

export const MOBILITY_REGIONS = [
  { key: "quadril", label: "Quadril" },
  { key: "tornozelo", label: "Tornozelo" },
  { key: "coluna_toracica", label: "Coluna torácica" },
  { key: "ombros", label: "Ombros" },
  { key: "core", label: "Estabilidade de core" },
  { key: "equilibrio", label: "Equilíbrio" },
] as const;
export type MobilityRegionKey = (typeof MOBILITY_REGIONS)[number]["key"];

export const DURATION_PRESETS = [5, 10, 15] as const;
export const DURATION_MAX = 180;
export const DIFFICULTY_VALUES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export const MAX_EXERCISES = 12;

export type MobilityContext = "independente" | "aquecimento" | "final";
export const CONTEXTS: ReadonlyArray<{ key: MobilityContext; label: string; icon: MsIconName }> = [
  { key: "independente", label: "Sessão independente", icon: "self_improvement" },
  { key: "aquecimento", label: "Aquecimento do treino", icon: "bolt" },
  { key: "final", label: "Final do treino", icon: "check_circle" },
];

export function contextFromParam(v: string | null): MobilityContext {
  return v === "aquecimento" || v === "final" ? v : "independente";
}
export function regionLabel(key: string): string {
  return MOBILITY_REGIONS.find((r) => r.key === key)?.label ?? key;
}

export interface MobilityDraft {
  regions: MobilityRegionKey[];
  /** minutos digitados ou escolhidos; null = ainda sem duração */
  duration: number | null;
  difficulty: number | null;
  exerciseIds: string[];
}

/** Primeiro problema do rascunho (texto para a pessoa), ou null se já dá para salvar. */
export function draftProblem(d: MobilityDraft): string | null {
  if (d.regions.length === 0) return "Escolha pelo menos uma região.";
  if (d.duration == null || !Number.isInteger(d.duration) || d.duration < 1 || d.duration > DURATION_MAX) return `Informe a duração em minutos (de 1 a ${DURATION_MAX}).`;
  if (d.difficulty == null) return "Diga como foi a dificuldade, de 0 a 10.";
  if (d.exerciseIds.length > MAX_EXERCISES) return `Escolha no máximo ${MAX_EXERCISES} exercícios.`;
  return null;
}

export interface MobilityWeek { week_start: string; week_end: string; done: number; minutes: number; goal: number | null; pct: number | null; extra: number }

/** "1 de 3 sessões" com meta; "Sem meta" sem ela (nunca 0%). */
export function weekProgressText(w: Pick<MobilityWeek, "done" | "goal">): string {
  if (w.goal == null) return "Sem meta";
  return `${w.done} de ${w.goal} ${w.goal === 1 ? "sessão" : "sessões"}`;
}
export function sessionsDoneText(n: number): string {
  return n === 0 ? "Nenhuma sessão esta semana" : `${n} ${n === 1 ? "sessão" : "sessões"} esta semana`;
}

/** Mensagem amigável para o `hint` das RPCs. */
export function mobilityErrorMessage(err: unknown): string {
  switch ((err as { hint?: string } | null)?.hint) {
    case "REGION_INVALID": return "Escolha pelo menos uma região.";
    case "DURATION_INVALID": return `A duração vai de 1 a ${DURATION_MAX} minutos.`;
    case "DIFFICULTY_INVALID": return "A dificuldade vai de 0 a 10.";
    case "DATE_INVALID": return "A data precisa ser dos últimos 7 dias.";
    case "EXERCISES_INVALID": return "Um dos exercícios escolhidos não vale para mobilidade. Tire-o e tente de novo.";
    case "CLINIC_INACTIVE": return "O acesso da sua clínica está pausado no momento.";
    default: return "Não foi possível salvar sua sessão. Tente de novo.";
  }
}
