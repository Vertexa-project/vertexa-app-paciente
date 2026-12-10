import { describe, expect, it } from "vitest";
import { addDays, agendaError, CANCEL_RULE, dayKey, daysText, groupSlotsByDay, requestStatusText, statusText, timeBR, whenBR, type AgendaSlot } from "./agenda";

const slot = (iso: string): AgendaSlot => ({ starts_at: iso, ends_at: iso, professional_id: "p", professional_name: "Dr", unit_id: null });

describe("agenda do paciente (regras puras)", () => {
  it("dia e hora são sempre em America/Sao_Paulo (UTC-3), mesmo perto da meia-noite", () => {
    expect(dayKey("2026-12-08T02:30:00Z")).toBe("2026-12-07");
    expect(dayKey("2026-12-08T03:00:00Z")).toBe("2026-12-08");
    expect(timeBR("2026-12-08T13:00:00Z")).toBe("10:00");
    expect(whenBR("2026-12-08T13:00:00Z")).toMatch(/08\/12 às 10:00$/);
  });
  it("soma dias sem virar o mês errado", () => { expect(addDays("2026-12-30", 3)).toBe("2027-01-02"); expect(addDays("2026-03-01", -1)).toBe("2026-02-28"); });
  it("agrupa os horários por dia de São Paulo", () => {
    const g = groupSlotsByDay([slot("2026-12-08T12:00:00Z"), slot("2026-12-08T13:00:00Z"), slot("2026-12-09T02:00:00Z"), slot("2026-12-09T12:00:00Z")]);
    expect(g.map((x) => [x.day, x.slots.length])).toEqual([["2026-12-08", 3], ["2026-12-09", 1]]);
  });
  it("status em português leigo: a confirmar, confirmada, presença confirmada, cancelada", () => {
    expect(statusText({ status: "pendente", patient_confirmed_at: null, canceled_by: null }).label).toBe("Aguardando a clínica confirmar");
    expect(statusText({ status: "confirmado", patient_confirmed_at: null, canceled_by: null }).label).toBe("Confirmada pela clínica");
    expect(statusText({ status: "confirmado", patient_confirmed_at: "2026-12-05T10:00:00Z", canceled_by: null }).label).toBe("Presença confirmada");
    expect(statusText({ status: "pendente", patient_confirmed_at: "2026-12-05T10:00:00Z", canceled_by: null }).label).toBe("Presença confirmada · aguardando a clínica");
    expect(statusText({ status: "desmarcado", patient_confirmed_at: null, canceled_by: "paciente" }).label).toBe("Cancelada por você");
    expect(statusText({ status: "desmarcado", patient_confirmed_at: null, canceled_by: "equipe" }).label).toBe("Cancelada pela clínica");
  });
  it("situação nova da clínica (E2): em consulta, realizada, faltou e canceladas aparecem com o próprio texto, não como \"Confirmada pela clínica\"", () => {
    const base = { status: "confirmado" as const, patient_confirmed_at: null, canceled_by: null };
    expect(statusText({ ...base, situation: "em_consulta" })).toEqual({ label: "Em consulta", tone: "ok" });
    expect(statusText({ ...base, situation: "realizada" }).label).toBe("Consulta realizada");
    expect(statusText({ ...base, situation: "faltou" })).toEqual({ label: "Não compareceu", tone: "off" });
    expect(statusText({ status: "desmarcado", patient_confirmed_at: null, canceled_by: "equipe", situation: "cancelada_profissional" }).label).toBe("Cancelada pela clínica");
    expect(statusText({ status: "desmarcado", patient_confirmed_at: null, canceled_by: "paciente", situation: "cancelada_paciente" }).label).toBe("Cancelada por você");
    // em consulta com presença confirmada antes: a situação atual manda
    expect(statusText({ ...base, patient_confirmed_at: "2026-12-05T10:00:00Z", situation: "em_consulta" }).label).toBe("Em consulta");
  });
  it("situação agendada ou confirmada segue as regras de antes; sem situação (servidor antigo) também", () => {
    expect(statusText({ status: "pendente", patient_confirmed_at: null, canceled_by: null, situation: "agendada" }).label).toBe("Aguardando a clínica confirmar");
    expect(statusText({ status: "confirmado", patient_confirmed_at: null, canceled_by: null, situation: "confirmada" }).label).toBe("Confirmada pela clínica");
    expect(statusText({ status: "confirmado", patient_confirmed_at: "2026-12-05T10:00:00Z", canceled_by: null, situation: "confirmada" }).label).toBe("Presença confirmada");
  });
  it("pedido à secretária: texto por situação e motivo da recusa", () => {
    expect(requestStatusText({ status: "aberto", refusal_reason: null })).toContain("secretária vai responder");
    expect(requestStatusText({ status: "recusado", refusal_reason: "Sem agenda" })).toBe("A clínica não conseguiu atender: Sem agenda");
    expect(requestStatusText({ status: "marcado", refusal_reason: null })).toContain("marcou sua consulta");
    expect(daysText([])).toBe("Qualquer dia");
    expect(daysText([1, 3])).toBe("Seg, Qua");
  });
  it("erros do servidor viram frase para leigo (sem código)", () => {
    expect(agendaError({ message: "SLOT_UNAVAILABLE" })).toBe("Esse horário acabou de ser ocupado. Escolha outro horário.");
    expect(agendaError({ message: "TOO_LATE" })).toContain("prazo");
    expect(agendaError({ message: "SELF_BOOKING_OFF" })).toContain("secretária");
    expect(agendaError({ message: "CLINIC_SUSPENDED" })).toContain("pausado");
    expect(agendaError({ message: "boom" })).toBe("Não foi possível concluir agora. Tente de novo.");
    expect(agendaError(null)).not.toMatch(/[A-Z_]{6,}/);
  });
  it("regra de cancelamento no singular e no plural; zero não mostra nada", () => {
    expect(CANCEL_RULE(24)).toContain("24 horas"); expect(CANCEL_RULE(1)).toContain("1 hora "); expect(CANCEL_RULE(0)).toBe("");
  });
});

describe("teleconsulta (E4)", () => {
  const room = "vertexa-" + "ab12cd34".repeat(8);
  it("safeTeleUrl só aceita o Jitsi público com o nome de sala do servidor", async () => {
    const { safeTeleUrl } = await import("./agenda");
    expect(safeTeleUrl(`https://meet.jit.si/${room}`)).toBe(`https://meet.jit.si/${room}`);
    for (const u of [undefined, null, "", "https://meet.jit.si/curta", `http://meet.jit.si/${room}`, `https://meet.jit.si.evil.com/${room}`, `https://evil.com/${room}`, `javascript:alert(1)`]) expect(safeTeleUrl(u)).toBeNull();
  });
  it("teleText diz quando a sala abre (30 min antes) ou que está aberta", async () => {
    const { teleText } = await import("./agenda");
    expect(teleText({ state: "opens_later", opens_at: "2026-12-11T12:30:00Z" })).toMatch(/A sala abre 30 min antes da consulta, às 09:30/);
    expect(teleText({ state: "open", opens_at: "2026-12-11T12:30:00Z", url: `https://meet.jit.si/${room}` })).toMatch(/aberta/);
  });
});
