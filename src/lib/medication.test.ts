import { describe, expect, it } from "vitest";

import { doseText, formatMg, medCard, medConfirmError, parseDose, reportError, upcomingText, validateReport, validityText } from "./medication";

const base = { enabled: true, medication: "Tirzepatida", dose_mg: 2.5, treatment_id: "t" };
describe("Aplicação de medicação no Início (A3 + E6)", () => {
  it("no dia: 'Hoje é dia da sua aplicação: Tirzepatida 2,5 mg' com o botão Informar que apliquei", () => {
    expect(medCard({ ...base, state: "today" })).toEqual({ overdue: false, headline: "Hoje é dia da sua aplicação: Tirzepatida 2,5 mg", detail: null, button: "Informar que apliquei" });
  });
  it("a dose só aparece se a equipe informou (sem dose, só o nome)", () => {
    expect(medCard({ ...base, dose_mg: null, state: "today" })?.headline).toBe("Hoje é dia da sua aplicação: Tirzepatida");
    expect(medCard({ ...base, dose_mg: undefined, state: "overdue", days_late: 2 })?.detail).toMatch(/^Tirzepatida · era há 2 dias/);
  });
  it("passou do dia: Aplicação atrasada (ontem / há N dias)", () => {
    expect(medCard({ ...base, state: "overdue", days_late: 1 })?.detail).toMatch(/Tirzepatida 2,5 mg · era ontem/);
    const c = medCard({ ...base, state: "overdue", days_late: 3 });
    expect(c?.headline).toBe("Aplicação atrasada");
    expect(c?.overdue).toBe(true);
    expect(c?.detail).toMatch(/há 3 dias/);
  });
  it("lembrete desligado, já avisou (ok) ou sem aplicação: nada aparece", () => {
    expect(medCard({ enabled: false })).toBeNull();
    expect(medCard({ ...base, enabled: false, state: "today" })).toBeNull();
    for (const s of ["ok", "none"] as const) expect(medCard({ ...base, state: s })).toBeNull();
    expect(medCard(undefined)).toBeNull();
  });
  it("mg com vírgula; erro do servidor em português", () => {
    expect(formatMg(10)).toBe("10 mg");
    expect(medConfirmError({ message: "NOTHING_DUE" })).toMatch(/Não há aplicação/);
    expect(medConfirmError(new Error("x"))).toMatch(/Tente de novo/);
  });
});

describe("Meus medicamentos", () => {
  it("dose e unidade nunca são inferidas", () => {
    expect(doseText(null, null)).toBe("Dose não informada");
    expect(doseText(2.5, "mg")).toBe("2,5 mg");
    expect(doseText(2.5, null)).toBe("2,5");
  });
  it("vigência só quando existe", () => {
    expect(validityText(null, null)).toBeNull();
    expect(validityText("2026-12-01", "2027-02-01")).toBe("Vale de 01/12/2026 até 01/02/2027");
    expect(validityText("2026-12-01", null)).toBe("Vale desde 01/12/2026");
  });
  it("o aviso do paciente aparece como relato até a equipe conferir", () => {
    const u = { id: "a", name: "Tirzepatida", scheduled_on: "2026-12-01", place: "clinic" as const, late: true, days_late: 3, reported: false, reported_on: null };
    expect(upcomingText(u)).toEqual({ label: "Atrasada há 3 dias", tone: "late" });
    expect(upcomingText({ ...u, reported: true, reported_on: "2026-12-03" })).toEqual({ label: "Você avisou em 03/12/2026. Sua equipe vai conferir.", tone: "reported" });
    expect(upcomingText({ ...u, late: false, days_late: 0 })).toEqual({ label: "Prevista", tone: "soon" });
  });
  it("relato do paciente: nome obrigatório; dose precisa de unidade; vazio fica vazio", () => {
    const f = { name: "Ozempic", kind: "medication" as const, dose: "", unit: "", frequency: "" };
    expect(validateReport(f)).toBeNull();
    expect(validateReport({ ...f, name: " " })).toMatch(/nome/);
    expect(validateReport({ ...f, dose: "2,5" })).toMatch(/unidade/);
    expect(validateReport({ ...f, dose: "abc", unit: "mg" })).toMatch(/número/);
    expect(parseDose("")).toBeNull();
    expect(parseDose("2,5")).toBe(2.5);
    expect(reportError({ message: "STATEMENT_EXISTS" })).toMatch(/já contou/);
  });
});
