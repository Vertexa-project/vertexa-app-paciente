// Semana de treinamento do paciente (Quadro #2055, Entrega 2). PURO: tipos da RPC e textos em português simples.
// As contas (cumprimento travado em 100, extras, cobertura, estado do dia) vêm prontas do servidor. Sem meta = "Sem meta" (nunca 0%). Minutos nunca se misturam com sessões.
import type { MsIconName } from "@/components/icons/msPaths";

export type DayState = "realizado" | "parcial" | "planejado" | "sem_registro" | "descanso" | "nada_previsto";
export interface TrainingDay {
  date: string;
  /** 1 = segunda ... 7 = domingo */
  dow: number;
  state: DayState;
  planned: number;
  planned_names: string[];
  strength_done: number;
  cardio_min: number;
  mobility_done: number;
  rest: boolean;
  is_today: boolean;
  is_future: boolean;
}
export interface TrainingWeek {
  week_start: string;
  week_end: string;
  is_current: boolean;
  prev_week: string;
  next_week: string | null;
  has_plan: boolean;
  strength: { done: number; goal: number | null; goal_source: "definida" | "plano" | null; pct: number | null; extra: number; partial: number };
  cardio: { minutes: number; sessions: number; goal: number | null; pct: number | null; extra_minutes: number };
  mobility: { done: number; minutes: number; goal: number | null; pct: number | null; extra: number };
  coverage: { valid: number; opportunities: number; pct: number | null };
  days: TrainingDay[];
}

export const WEEKDAY_SHORT = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"] as const;
export const STATE_LABEL: Record<DayState, string> = { realizado: "Feito", parcial: "Parcial", planejado: "Previsto", sem_registro: "Sem registro", descanso: "Descanso", nada_previsto: "Livre" };
export const STATE_HELP: Record<DayState, string> = {
  realizado: "treino feito",
  parcial: "começou ou fez só parte",
  planejado: "ainda por vir",
  sem_registro: "tinha treino e nada foi registrado",
  descanso: "dia de descanso",
  nada_previsto: "nada previsto",
};
export const STATE_ICON: Record<DayState, MsIconName> = { realizado: "check_circle", parcial: "timelapse", planejado: "schedule", sem_registro: "help", descanso: "bedtime", nada_previsto: "radio_button_unchecked" };

export const sessionsWord = (n: number) => (n === 1 ? "sessão" : "sessões");
export function dayBR(iso: string): string { const [, m, d] = iso.split("-"); return `${d}/${m}`; }

export function strengthText(s: Pick<TrainingWeek["strength"], "done" | "goal">): string {
  return s.goal == null ? "Sem meta" : `${s.done} de ${s.goal} ${sessionsWord(s.goal)}`;
}
export function cardioText(c: Pick<TrainingWeek["cardio"], "minutes" | "goal">): string {
  return c.goal == null ? "Sem meta" : `${c.minutes} de ${c.goal} min`;
}
export function mobilityText(m: Pick<TrainingWeek["mobility"], "done" | "goal">): string {
  return m.goal == null ? "Sem meta" : `${m.done} de ${m.goal} ${sessionsWord(m.goal)}`;
}
export function strengthSub(s: TrainingWeek["strength"]): string {
  const parts = [s.done === 0 ? "Nenhum treino concluído" : `${s.done} ${s.done === 1 ? "treino concluído" : "treinos concluídos"}`];
  if (s.extra > 0) parts.push(`${s.extra} a mais que a meta`);
  if (s.partial > 0) parts.push(`${s.partial} ${s.partial === 1 ? "começado" : "começados"} sem concluir`);
  return parts.join(" · ");
}
export function cardioSub(c: TrainingWeek["cardio"]): string {
  const parts = [c.minutes === 0 ? "Nenhuma atividade registrada" : `${c.minutes} min em ${c.sessions} ${sessionsWord(c.sessions)}`];
  if (c.extra_minutes > 0) parts.push(`${c.extra_minutes} min a mais que a meta`);
  return parts.join(" · ");
}
export function mobilitySub(m: TrainingWeek["mobility"]): string {
  const parts = [m.done === 0 ? "Nenhuma sessão registrada" : `${m.done} ${sessionsWord(m.done)}${m.minutes > 0 ? ` · ${m.minutes} min` : ""}`];
  if (m.extra > 0) parts.push(`${m.extra} a mais que a meta`);
  return parts.join(" · ");
}
/** De onde veio a meta de força, para explicar na tela. */
export function strengthSourceNote(s: TrainingWeek["strength"]): string | null {
  return s.goal_source === "plano" ? `Sua meta de força vem do seu plano de treino: ${s.goal} ${s.goal === 1 ? "dia" : "dias"} na semana.` : null;
}
export function coverageText(c: TrainingWeek["coverage"]): string {
  if (c.pct == null) return "Ainda não há dia com treino previsto para contar.";
  return `Você registrou ${c.valid} de ${c.opportunities} ${c.opportunities === 1 ? "dia" : "dias"} com treino previsto.`;
}
export function weekLabel(w: Pick<TrainingWeek, "week_start" | "week_end" | "is_current">): string {
  return `${w.is_current ? "Esta semana · " : ""}${dayBR(w.week_start)} a ${dayBR(w.week_end)}`;
}
export function dayAria(d: TrainingDay): string {
  const extra = [d.strength_done > 0 ? `${d.strength_done} ${d.strength_done === 1 ? "treino" : "treinos"}` : "", d.cardio_min > 0 ? `${d.cardio_min} min de cardio` : "", d.mobility_done > 0 ? `${d.mobility_done} de mobilidade` : ""].filter(Boolean).join(", ");
  return `${WEEKDAY_SHORT[d.dow - 1]} ${dayBR(d.date)}: ${STATE_LABEL[d.state]}${extra ? `, ${extra}` : ""}${d.planned_names.length ? `. Previsto: ${d.planned_names.join(", ")}` : ""}`;
}
