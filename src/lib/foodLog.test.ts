import { describe, expect, it } from "vitest";

import { blankDraft, checkDraft, dayChip, dayKey, dayStatus, dayTitle, defaultSlot, draftTotal, lastDays, parseNum, statusMessage, toDraft } from "./foodLog";

describe("foodLog — números do paciente", () => {
  it("lê vírgula e ponto, vazio vira 0, lixo e negativo viram erro", () => {
    expect(parseNum("1,5")).toBe(1.5);
    expect(parseNum("200")).toBe(200);
    expect(parseNum("  ")).toBe(0);
    expect(parseNum("abc")).toBeNull();
    expect(parseNum("-3")).toBeNull();
    expect(parseNum("1,2,3")).toBeNull();
  });
  it("refeição provável pelo horário", () => {
    expect([7, 10, 13, 16, 20, 23, 3].map(defaultSlot)).toEqual(["cafe", "lanche_manha", "almoco", "lanche_tarde", "jantar", "ceia", "outro"]);
  });
});

describe("foodLog — conferir antes de salvar", () => {
  const item = (over: Partial<ReturnType<typeof blankDraft>>) => ({ ...blankDraft("k"), name: "Arroz", kcal: "200", ...over });
  it("sem nenhum alimento não salva", () => {
    expect(checkDraft([blankDraft("a")])).toMatchObject({ ok: false, message: "Coloque pelo menos um alimento." });
  });
  it("exige nome e aponta o item com problema", () => {
    expect(checkDraft([item({ name: "", kcal: "50", key: "x" })])).toMatchObject({ ok: false, itemKey: "x", message: "Falta o nome de um alimento." });
    const r = checkDraft([item({ kcal: "2oo", key: "y" })]);
    expect(r).toMatchObject({ ok: false, itemKey: "y" });
    expect((r as { message: string }).message).toContain("Confira os números de “Arroz”");
  });
  it("valor absurdo é recusado", () => {
    expect(checkDraft([item({ kcal: "99999" })])).toMatchObject({ ok: false });
    expect(checkDraft([item({ protein_g: "900" })])).toMatchObject({ ok: false });
  });
  it("soma com uma casa, campo vazio é 0, ignora linha totalmente em branco", () => {
    const r = checkDraft([item({ kcal: "300,5", protein_g: "8" }), { ...blankDraft("z"), name: "Café", kcal: "2" }, blankDraft("vazio")]);
    expect(r.ok).toBe(true);
    if ("total" in r) expect(r.total).toEqual({ kcal: 302.5, protein_g: 8, carb_g: 0, fat_g: 0 });
  });
  it("total ao vivo ignora campo inválido (conta 0) sem quebrar", () => {
    expect(draftTotal([item({ kcal: "100" }), item({ kcal: "x" })]).kcal).toBe(100);
  });
  it("toDraft mostra número com vírgula", () => {
    expect(toDraft({ name: "Pão", quantity_text: "2 un", kcal: 300.5, protein_g: 8, carb_g: 58, fat_g: 3, uncertain: true }, "k")).toMatchObject({ kcal: "300,5", protein_g: "8", uncertain: true });
  });
});

describe("foodLog — dias e meta", () => {
  it("dias com data local", () => {
    const t = new Date(2026, 11, 10, 22, 0);
    expect(lastDays(3, t)).toEqual(["2026-12-10", "2026-12-09", "2026-12-08"]);
    expect(dayKey(new Date(2026, 0, 1))).toBe("2026-01-01");
    expect(dayTitle("2026-12-10", t)).toBe("Hoje");
    expect(dayTitle("2026-12-09", t)).toBe("Ontem");
    expect(dayTitle("2026-12-07", t)).toBe("Segunda-feira, 7 de dezembro");
    expect(dayChip("2026-12-09")).toEqual({ weekday: "qua", day: "9" });
  });
  it("meta: ±10% é dentro; sem meta não cobra; texto sem culpa", () => {
    expect(dayStatus(1900, 2000)).toBe("dentro");
    expect(dayStatus(1500, 2000)).toBe("abaixo");
    expect(dayStatus(2500, 2000)).toBe("acima");
    expect(dayStatus(10, null)).toBe("sem_meta");
    expect(statusMessage(1500, 2000)).toBe("Ainda cabem ≈ 500 kcal na meta de 2.000 kcal.");
    expect(statusMessage(2500, 2000)).toBe("Passou ≈ 500 kcal da meta de 2.000 kcal.");
    expect(statusMessage(2000, 2000)).toBe("Você está dentro da meta de 2.000 kcal.");
    expect(statusMessage(1, undefined)).toBe("Sua nutricionista ainda não definiu uma meta de calorias.");
  });
});
