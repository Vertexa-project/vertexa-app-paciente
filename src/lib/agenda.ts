// Agenda do paciente (Quadro #2055 · E7) — regras puras do app. Os horários livres, a reserva e os prazos são decididos no banco (America/Sao_Paulo);
// aqui só se apresenta o texto e se agrupa o que o servidor devolveu. O paciente só vê horários e as próprias consultas, nunca dado de outro paciente.
export interface AgendaProfessional { id: string; name: string }
export interface AgendaService { id: string; name: string; duration_min: number; professionals: AgendaProfessional[] }
export interface AgendaOptions {
  enabled: boolean;
  suspended?: boolean;
  confirm_mode?: "auto" | "recepcao";
  rules?: { min_notice_hours: number; max_window_days: number; cancel_notice_hours: number };
  units?: { id: string; name: string }[];
  services: AgendaService[];
}
export interface AgendaSlot { starts_at: string; ends_at: string; professional_id: string; professional_name: string; unit_id: string | null }
export interface MyAppointment {
  id: string; starts_at: string; ends_at: string | null; status: "confirmado" | "pendente" | "desmarcado"; title: string; type: string; origin: "painel" | "paciente" | "pedido";
  service_id: string | null; professional_id: string | null; professional_name: string | null; unit_name: string | null; patient_confirmed_at: string | null; canceled_by: "paciente" | "equipe" | null;
  can_cancel: boolean; can_reschedule: boolean; can_confirm: boolean;
  /** Consulta online (Quadro #2570 E4). O servidor só manda `tele` quando há sala e a consulta não está cancelada; o `url` só vem de 30 min antes até o fim. */
  situation?: string; is_telemedicine?: boolean; tele?: TeleInfo | null;
}
export type TeleInfo = { state: "opens_later"; opens_at: string; url?: undefined } | { state: "open"; opens_at: string; url: string };
export interface MyRequest {
  id: string; status: "aberto" | "marcado" | "recusado" | "cancelado"; preferred_days: number[]; preferred_period: Period; note: string | null; service_name: string | null; refusal_reason: string | null; created_at: string;
}
export interface MyAgenda { self_booking_enabled: boolean; cancel_notice_hours: number; appointments: MyAppointment[]; requests: MyRequest[] }
export type Period = "manha" | "tarde" | "noite" | "qualquer";

export const PERIOD_LABEL: Record<Period, string> = { manha: "Manhã", tarde: "Tarde", noite: "Noite", qualquer: "Tanto faz" };
export const WEEKDAY_LABEL: Record<number, string> = { 1: "Segunda", 2: "Terça", 3: "Quarta", 4: "Quinta", 5: "Sexta", 6: "Sábado", 7: "Domingo" };

const TZ = "America/Sao_Paulo";
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, ...o });

/** AAAA-MM-DD no fuso de São Paulo. */
export function dayKey(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return p;
}
export const todayKey = (now: Date = new Date()): string => dayKey(now);
export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}
export function timeBR(iso: string): string { return fmt({ hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso)); }
/** "seg., 08/12 às 10:00" */
export function whenBR(iso: string): string {
  const d = new Date(iso);
  return `${fmt({ weekday: "short" }).format(d)}, ${fmt({ day: "2-digit", month: "2-digit" }).format(d)} às ${timeBR(iso)}`;
}
/** "seg., 08/12" a partir de AAAA-MM-DD (meio-dia UTC evita virar o dia). */
export function dayLabel(key: string): string {
  const d = new Date(`${key}T12:00:00Z`);
  return `${new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "short" }).format(d)} ${new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit" }).format(d)}`;
}

/** Agrupa os horários por dia (já em ordem). */
export function groupSlotsByDay(slots: AgendaSlot[]): { day: string; slots: AgendaSlot[] }[] {
  const out: { day: string; slots: AgendaSlot[] }[] = [];
  for (const s of slots) {
    const day = dayKey(s.starts_at);
    const last = out[out.length - 1];
    if (last && last.day === day) last.slots.push(s); else out.push({ day, slots: [s] });
  }
  return out;
}

/** Situação da consulta: a do servidor ou, na falta dela, a que o status dá. */
export function situationKey(a: Pick<MyAppointment, "status" | "canceled_by"> & { situation?: string }): string {
  if (a.situation) return a.situation;
  if (a.status === "desmarcado") return a.canceled_by === "paciente" ? "cancelada_paciente" : "cancelada_profissional";
  return a.status === "pendente" ? "agendada" : "confirmada";
}
const OPEN_SITUATIONS = ["agendada", "confirmada", "em_consulta"];
/** "Próximas consultas": só agendada, confirmada ou em consulta, com o fim ainda no futuro (sem fim, conta 1 h depois do início). Realizada, falta e canceladas vão para as anteriores. */
export function isUpcoming(a: MyAppointment, now: number = Date.now()): boolean {
  if (!OPEN_SITUATIONS.includes(situationKey(a))) return false;
  const start = new Date(a.starts_at).getTime();
  const end = a.ends_at ? new Date(a.ends_at).getTime() : NaN;
  return (Number.isFinite(end) && end > start ? end : start + 60 * 60 * 1000) > now;
}
/** Confirmar presença, remarcar e cancelar: só agendada ou confirmada, antes do início (o servidor ainda confere o prazo). Em consulta mostra só a sala e a situação. */
export function canAct(a: MyAppointment, now: number = Date.now()): boolean {
  const s = situationKey(a);
  return (s === "agendada" || s === "confirmada") && new Date(a.starts_at).getTime() > now;
}

/** Situação da consulta na clínica (E2). O app mostra o texto do que aconteceu; "agendada" e "confirmada" seguem o status e a presença confirmada. */
export function statusText(a: Pick<MyAppointment, "status" | "patient_confirmed_at" | "canceled_by"> & { situation?: string }): { label: string; tone: "ok" | "wait" | "off" } {
  if (a.situation === "em_consulta") return { label: "Em consulta", tone: "ok" };
  if (a.situation === "realizada") return { label: "Consulta realizada", tone: "ok" };
  if (a.situation === "faltou") return { label: "Não compareceu", tone: "off" };
  if (a.situation === "cancelada_paciente") return { label: "Cancelada por você", tone: "off" };
  if (a.situation === "cancelada_profissional") return { label: "Cancelada pela clínica", tone: "off" };
  if (a.status === "desmarcado") return { label: a.canceled_by === "paciente" ? "Cancelada por você" : "Cancelada pela clínica", tone: "off" };
  if (a.patient_confirmed_at && a.status === "pendente")
    return { label: "Presença confirmada · aguardando a clínica", tone: "wait" };
  if (a.patient_confirmed_at) return { label: "Presença confirmada", tone: "ok" };
  if (a.status === "pendente") return { label: "Aguardando a clínica confirmar", tone: "wait" };
  return { label: "Confirmada pela clínica", tone: "ok" };
}

export function requestStatusText(r: Pick<MyRequest, "status" | "refusal_reason">): string {
  if (r.status === "aberto") return "Enviado. A secretária vai responder por aqui.";
  if (r.status === "marcado") return "A secretária marcou sua consulta. Veja em Próximas consultas.";
  if (r.status === "recusado") return `A clínica não conseguiu atender${r.refusal_reason ? `: ${r.refusal_reason}` : "."}`;
  return "Você cancelou este pedido.";
}

export function daysText(days: number[]): string {
  if (!days.length) return "Qualquer dia";
  return days.map((d) => WEEKDAY_LABEL[d]?.slice(0, 3)).filter(Boolean).join(", ");
}

export function agendaError(err: unknown): string {
  const msg = (err as { message?: string } | null)?.message ?? "";
  if (msg.includes("SLOT_UNAVAILABLE")) return "Esse horário acabou de ser ocupado. Escolha outro horário.";
  if (msg.includes("SELF_BOOKING_OFF")) return "A clínica não está marcando pelo app agora. Fale com a secretária.";
  if (msg.includes("TOO_LATE")) return "Já passou do prazo para mudar essa consulta pelo app. Fale com a secretária.";
  if (msg.includes("TOO_MANY_BOOKINGS")) return "Você já tem 5 consultas marcadas pelo app. Para marcar outra, cancele uma ou fale com a secretária.";
  if (msg.includes("TOO_MANY_REQUESTS")) return "Você já tem 3 pedidos abertos. Espere a resposta da secretária.";
  if (msg.includes("CLINIC_SUSPENDED")) return "A clínica está com o atendimento pausado. Tente mais tarde.";
  if (msg.includes("APPOINTMENT_NOT_FOUND") || msg.includes("REQUEST_NOT_FOUND")) return "Essa consulta não está mais disponível. Atualize a tela.";
  if (msg.includes("SERVICE_UNAVAILABLE")) return "Esse tipo de consulta não está disponível para marcar pelo app.";
  return "Não foi possível concluir agora. Tente de novo.";
}

export const CANCEL_RULE = (hours: number): string =>
  hours <= 0 ? "" : `Para cancelar ou remarcar pelo app, é preciso avisar com pelo menos ${hours} ${hours === 1 ? "hora" : "horas"} de antecedência.`;

/** Só abre o Jitsi público com o nome de sala que o servidor gera (nada de outro endereço vindo de resposta inesperada). */
export const TELE_URL_RE = /^https:\/\/meet\.jit\.si\/vertexa-[0-9a-f]{64}$/;
export const safeTeleUrl = (url: string | undefined | null): string | null => (url && TELE_URL_RE.test(url) ? url : null);

/** Texto do cartão da teleconsulta: dentro da janela, o convite; fora, quando a sala abre. */
export function teleText(t: TeleInfo): string {
  return t.state === "open" ? "A sala está aberta. Entre pelo botão quando for a hora da consulta." : `A sala abre 30 min antes da consulta, às ${timeBR(t.opens_at)} (${dayLabel(dayKey(t.opens_at))}).`;
}
