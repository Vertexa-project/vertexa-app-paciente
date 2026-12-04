// Medicamentos do paciente (A3 + Quadro #2055 · E6) — regras puras do app. O estado (prevista/atrasada) é calculado no banco em America/Sao_Paulo
// (RPCs med_patient_today e my_medications); aqui só se apresenta o texto. "Informar que apliquei" é um RELATO: a equipe confere e só ela marca como realizada.
export interface MedToday {
  enabled: boolean;
  state?: "today" | "overdue" | "ok" | "none";
  due_on?: string | null;
  days_late?: number;
  treatment_id?: string;
  medication?: string;
  dose_mg?: number | null;
  weekday?: number;
}

/** 2,5 mg · 10 mg. */
export function formatMg(mg: number): string {
  return `${Number(mg).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} mg`;
}

export interface MedCard { overdue: boolean; headline: string; detail: string | null; button: string }

export const REPORT_BUTTON = "Informar que apliquei";

/** Só há cartão quando a clínica ligou o lembrete E há aplicação de hoje ou vencida ainda sem aviso seu. A dose só aparece se a equipe a informou. */
export function medCard(m: MedToday | null | undefined): MedCard | null {
  if (!m || !m.enabled || !m.medication) return null;
  const what = m.dose_mg != null ? `${m.medication} ${formatMg(m.dose_mg)}` : m.medication;
  if (m.state === "today") return { overdue: false, headline: `Hoje é dia da sua aplicação: ${what}`, detail: null, button: REPORT_BUTTON };
  if (m.state === "overdue") {
    const n = m.days_late ?? 1;
    return { overdue: true, headline: "Aplicação atrasada", detail: `${what} · era ${n === 1 ? "ontem" : `há ${n} dias`}. Se já aplicou, toque em “${REPORT_BUTTON}”.`, button: REPORT_BUTTON };
  }
  return null;
}

export function medConfirmError(err: unknown): string {
  const msg = (err as { message?: string } | null)?.message ?? "";
  if (msg.includes("NOTHING_DUE")) return "Não há aplicação para informar agora.";
  return "Não foi possível enviar agora. Tente de novo.";
}

// ───────── Meus medicamentos
export interface MyMedItem {
  id: string; name: string; kind: "medication" | "supplement"; status: "active" | "suspended"; dose: number | null; unit: string | null; route: string | null; frequency: string | null;
  valid_from: string | null; valid_to: string | null; suspended_reason: string | null;
}
export interface MyMedUpcoming { id: string; name: string; scheduled_on: string; place: "clinic" | "home"; late: boolean; days_late: number; reported: boolean; reported_on: string | null }
export interface MyMedReport { id: string; name: string; dose: number | null; unit: string | null; frequency: string | null; created_at: string }
export interface MyMedRecent { id: string; name: string; done_on: string; dose: number | null; unit: string | null }
export interface MyMedications { enabled: boolean; today?: string; items: MyMedItem[]; reports: MyMedReport[]; upcoming: MyMedUpcoming[]; recent: MyMedRecent[] }

export function dateBR(iso: string | null | undefined): string {
  return iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split("-").reverse().join("/") : "—";
}
const num = (n: number) => Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 3 });
/** Dose e unidade só aparecem se a equipe informou; nada é preenchido por conta própria. */
export function doseText(dose: number | null | undefined, unit: string | null | undefined): string {
  if (dose == null) return "Dose não informada";
  return unit ? `${num(dose)} ${unit}` : num(dose);
}
export function validityText(from: string | null, to: string | null): string | null {
  if (!from && !to) return null;
  if (from && to) return `Vale de ${dateBR(from)} até ${dateBR(to)}`;
  return from ? `Vale desde ${dateBR(from)}` : `Vale até ${dateBR(to)}`;
}
export function upcomingText(u: MyMedUpcoming): { label: string; tone: "late" | "soon" | "reported" } {
  if (u.reported) return { label: `Você avisou em ${dateBR(u.reported_on)}. Sua equipe vai conferir.`, tone: "reported" };
  if (u.late) return { label: u.days_late === 1 ? "Atrasada há 1 dia" : `Atrasada há ${u.days_late} dias`, tone: "late" };
  return { label: "Prevista", tone: "soon" };
}
export const PLACE_TEXT = { clinic: "Na clínica", home: "Em casa" } as const;

export interface ReportForm { name: string; kind: "medication" | "supplement"; dose: string; unit: string; frequency: string }
export function parseDose(raw: string): number | null {
  const t = raw.trim().replace(",", ".");
  const n = Number(t);
  return t !== "" && Number.isFinite(n) && n > 0 && n <= 100000 ? Math.round(n * 1000) / 1000 : null;
}
export function validateReport(f: ReportForm): string | null {
  if (f.name.trim().length === 0) return "Escreva o nome do medicamento ou suplemento.";
  if (f.dose.trim() !== "" && parseDose(f.dose) === null) return "A dose precisa ser um número (ex.: 2,5). Se não souber, deixe vazio.";
  if (f.dose.trim() !== "" && f.unit.trim() === "") return "Se informar a dose, informe também a unidade (mg, ml…).";
  return null;
}
export function reportError(err: unknown): string {
  const msg = (err as { message?: string } | null)?.message ?? "";
  if (msg.includes("STATEMENT_EXISTS")) return "Você já contou esse medicamento. Sua equipe ainda vai conferir.";
  if (msg.includes("UNIT_REQUIRED")) return "Se informar a dose, informe também a unidade (mg, ml…).";
  return "Não foi possível enviar agora. Tente de novo.";
}
