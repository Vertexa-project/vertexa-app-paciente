import { describe, expect, it } from "vitest";

import {
  buildSteps, cardTitle, dayMonthBR, emergencyStepIndex, examFileProblem, examObjectPath, hasAreaQuestions, homeCardState, isQuestionVisible, isStepped, visibleAnswers,
  type PreConsultaQuestion, type PreConsultaRow,
} from "./preConsulta";

const row = (o: Partial<PreConsultaRow> = {}): PreConsultaRow => ({ id: "1", appointment_starts_at: "2026-11-25T15:00:00Z", status: "enviada", questions: [], answers: {}, sent_at: "2026-11-20T12:00:00Z", answered_at: null, ...o });
const now = new Date("2026-11-22T12:00:00Z");

describe("pré-consulta no app: regras puras", () => {
  it("data em Brasília e título do cartão", () => {
    expect(dayMonthBR("2026-11-25T02:30:00Z")).toBe("24/11");
    expect(cardTitle("25/11")).toBe("Pré-consulta da sua consulta de 25/11");
    expect(cardTitle("")).toBe("Pré-consulta");
  });
  it("cartão do Início: responder, rascunho, enviada por 7 dias, some se cancelada ou consulta passou", () => {
    expect(homeCardState(row(), now)).toEqual({ kind: "responder", when: "25/11", draft: false });
    expect(homeCardState(row({ status: "rascunho" }), now)).toEqual({ kind: "responder", when: "25/11", draft: true });
    expect(homeCardState(row({ status: "respondida", answered_at: "2026-11-21T12:00:00Z" }), now)).toEqual({ kind: "enviada", when: "25/11" });
    expect(homeCardState(row({ status: "respondida", answered_at: "2026-11-10T12:00:00Z" }), now)).toBeNull();
    expect(homeCardState(row({ status: "cancelada" }), now)).toBeNull();
    expect(homeCardState(row({ appointment_starts_at: "2026-11-10T12:00:00Z" }), now)).toBeNull();
    expect(homeCardState(null, now)).toBeNull();
    expect(homeCardState(row({ appointment_starts_at: null }), now)).toEqual({ kind: "responder", when: "", draft: false });
  });
  it("arquivo de exame: só PDF/foto, até 15 MB, até 10 arquivos", () => {
    expect(examFileProblem({ type: "application/pdf", size: 1000 }, 0)).toBeNull();
    expect(examFileProblem({ type: "image/jpeg", size: 1000 }, 9)).toBeNull();
    expect(examFileProblem({ type: "application/zip", size: 1000 }, 0)).toMatch(/PDF ou foto/);
    expect(examFileProblem({ type: "application/pdf", size: 16 * 1024 * 1024 }, 0)).toMatch(/15 MB/);
    expect(examFileProblem({ type: "application/pdf", size: 0 }, 0)).toMatch(/vazio/);
    expect(examFileProblem({ type: "application/pdf", size: 10 }, 10)).toMatch(/10 arquivos/);
  });
  it("caminho no storage: <paciente>/pre-consulta/<uuid>.<ext>", () => {
    expect(examObjectPath("pat", "application/pdf", "u1")).toBe("pat/pre-consulta/u1.pdf");
    expect(examObjectPath("pat", "image/png", "u2")).toBe("pat/pre-consulta/u2.png");
  });
});

describe("seções e áreas (#1497)", () => {
  const qs: PreConsultaQuestion[] = [
    { id: "g", label: "Geral?", type: "short", section: "Identificação", area: "geral" },
    { id: "c", label: "Cardio?", type: "long", section: "Cardiologia — A", area: "cardio" },
    { id: "n", label: "Nutri?", type: "long", section: "Nutrição — A", area: "nutri" },
    { id: "i", label: "Integrada?", type: "long", section: "Integrada", area: "ambas" },
  ];
  it("visibilidade igual à da RPC: geral sempre; área escolhida; 'as duas' vê tudo; sem escolha só o geral", () => {
    const vis = (a: Parameters<typeof isQuestionVisible>[1]) => qs.filter((q) => isQuestionVisible(q, a)).map((q) => q.id);
    expect(vis("cardio")).toEqual(["g", "c"]);
    expect(vis("nutri")).toEqual(["g", "n"]);
    expect(vis("ambas")).toEqual(["g", "c", "n", "i"]);
    expect(vis(null)).toEqual(["g"]);
  });
  it("etapas: uma por seção, só das visíveis, na ordem; aviso de emergência na primeira seção de Cardiologia", () => {
    expect(buildSteps(qs, "cardio").map((s) => s.title)).toEqual(["Identificação", "Cardiologia — A"]);
    expect(buildSteps(qs, "nutri").map((s) => s.title)).toEqual(["Identificação", "Nutrição — A"]);
    expect(buildSteps(qs, "ambas").map((s) => s.title)).toEqual(["Identificação", "Cardiologia — A", "Nutrição — A", "Integrada"]);
    expect(emergencyStepIndex(buildSteps(qs, "ambas"))).toBe(1);
    expect(emergencyStepIndex(buildSteps(qs, "nutri"))).toBe(-1);
  });
  it("pedido antigo: sem seção nem área não é por etapas", () => {
    const old: PreConsultaQuestion[] = [{ id: "a", label: "Objetivo?", type: "long" }, { id: "b", label: "Peso?", type: "short" }];
    expect(isStepped(old)).toBe(false);
    expect(hasAreaQuestions(old)).toBe(false);
    expect(buildSteps(old, null)).toEqual([{ title: null, questions: old }]);
    expect(isStepped([{ id: "a", label: "Objetivo?", type: "long", section: "Só seção" }])).toBe(true);
  });
  it("respostas enviadas: só as visíveis e preenchidas", () => {
    expect(visibleAnswers(qs, { g: "x", c: "Não sei", n: "2 litros", i: " " }, "cardio")).toEqual({ g: "x", c: "Não sei" });
  });
});
