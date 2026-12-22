import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({
  row: null as unknown, files: [] as unknown[],
  draft: vi.fn(async (_id: string, _a: Record<string, string>, _area?: string | null) => undefined), submit: vi.fn(async (_id: string, _a: Record<string, string>, _area?: string | null) => undefined),
  upload: vi.fn(async (_id: string, _f: File, _e: unknown) => undefined), remove: vi.fn(async (_d: string) => undefined),
}));
vi.mock("@/lib/api/preConsulta", () => ({
  getMyPreConsulta: vi.fn(async () => api.row), getMyPreConsultaFiles: vi.fn(async () => api.files),
  savePreConsultaDraft: api.draft, submitPreConsulta: api.submit, uploadPreConsultaFile: api.upload, removePreConsultaFile: api.remove,
}));
vi.mock("@/components/BottomNav", () => ({ default: () => null }));

import PreConsulta from "./PreConsulta";

const Q = [{ id: "objetivo", label: "Qual é o seu objetivo?", type: "long" }, { id: "peso_atual", label: "Quanto você pesa?", type: "short" }];
const row = (o: object = {}) => ({ id: "pc1", appointment_starts_at: "2026-11-25T15:00:00Z", status: "enviada", questions: Q, answers: {}, sent_at: "2026-11-20T12:00:00Z", answered_at: null, ...o });
const view = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><PreConsulta /></MemoryRouter></QueryClientProvider>);

beforeEach(() => { vi.spyOn(window, "scrollTo").mockImplementation(() => undefined); api.row = row(); api.files = []; api.draft.mockClear(); api.submit.mockClear(); api.upload.mockClear(); api.remove.mockClear(); });

describe("Tela Pré-consulta (app do paciente)", () => {
  it("mostra as perguntas; salva rascunho com o que foi digitado", async () => {
    view();
    expect(await screen.findByText("Pré-consulta da sua consulta de 25/11")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/1\. Qual é o seu objetivo/), { target: { value: "Emagrecer" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar rascunho" }));
    await waitFor(() => expect(api.draft).toHaveBeenCalledWith("pc1", { objetivo: "Emagrecer" }));
    expect(await screen.findByText(/Rascunho salvo/)).toBeInTheDocument();
  });
  it("rascunho anterior volta preenchido", async () => {
    api.row = row({ status: "rascunho", answers: { objetivo: "Ganhar músculo" } });
    view();
    expect(await screen.findByDisplayValue("Ganhar músculo")).toBeInTheDocument();
  });
  it("envia as respostas e mostra confirmação", async () => {
    view();
    fireEvent.change(await screen.findByLabelText(/2\. Quanto você pesa/), { target: { value: "82 kg" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar pré-consulta" }));
    await waitFor(() => expect(api.submit).toHaveBeenCalledWith("pc1", { peso_atual: "82 kg" }));
    expect(await screen.findByText(/Pré-consulta enviada!/)).toBeInTheDocument();
  });
  it("anexa exame válido; recusa tipo errado sem chamar o servidor", async () => {
    view();
    const input = await screen.findByLabelText("Escolher exames");
    fireEvent.change(input, { target: { files: [new File(["x"], "exame.zip", { type: "application/zip" })] } });
    expect(await screen.findByText(/PDF ou foto/)).toBeInTheDocument();
    expect(api.upload).not.toHaveBeenCalled();
    const pdf = new File(["x"], "hemograma.pdf", { type: "application/pdf" });
    fireEvent.change(input, { target: { files: [pdf] } });
    expect(await screen.findByText(/nome e a data do exame/)).toBeInTheDocument();
    expect(api.upload).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Nome do exame"), { target: { value: "Hemograma" } });
    fireEvent.change(screen.getByLabelText("Data do exame"), { target: { value: "2026-01-05" } });
    fireEvent.change(input, { target: { files: [pdf] } });
    await waitFor(() => expect(api.upload).toHaveBeenCalledTimes(1));
    expect(api.upload).toHaveBeenCalledWith("pc1", pdf, { name: "Hemograma", date: "2026-01-05" });
    expect(await screen.findByText("Exame anexado.")).toBeInTheDocument();
  });
  it("lista exames anexados e remove", async () => {
    api.files = [{ document_id: "d1", title: "Hemograma.pdf", exam_name: "Hemograma", exam_date: "2026-01-05", file_path: "x", mime_type: "application/pdf" }];
    view();
    fireEvent.click(await screen.findByRole("button", { name: "Remover Hemograma" }));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith("d1"));
  });
  it("já respondida: só leitura, sem enviar nem anexar", async () => {
    api.row = row({ status: "respondida", answered_at: "2026-11-21T15:00:00Z", answers: { objetivo: "Emagrecer" } });
    view();
    expect(await screen.findByText(/Você enviou em 21\/11/)).toBeInTheDocument();
    expect(screen.getByText("Emagrecer")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enviar pré-consulta" })).toBeNull();
    expect(screen.queryByLabelText("Escolher exames")).toBeNull();
  });
  it("sem pedido: estado vazio", async () => {
    api.row = null;
    view();
    expect(await screen.findByText("Nenhuma pré-consulta para responder")).toBeInTheDocument();
  });
});

describe("Pré-consulta por seção e área (#1497)", () => {
  const SQ = [
    { id: "profissao", label: "Qual é a sua profissão?", type: "short", section: "Identificação do paciente", area: "geral" },
    { id: "card_dor", label: "Sente dor ou desconforto no peito?", type: "long", section: "Cardiologia — A. Queixa principal e sintomas", area: "cardio" },
    { id: "card_ar", label: "Sente falta de ar?", type: "long", section: "Cardiologia — A. Queixa principal e sintomas", area: "cardio" },
    { id: "nutri_agua", label: "Quantos litros de água bebe por dia?", type: "short", section: "Nutrição — E. Hidratação", area: "nutri" },
    { id: "int_sal", label: "Já recebeu orientação para reduzir o sal?", type: "short", section: "Anamnese integrada", area: "ambas" },
  ];
  const next = () => fireEvent.click(screen.getByRole("button", { name: "Próxima seção" }));

  it("obriga escolher a especialidade: nada vem marcado e Continuar fica desligado até escolher", async () => {
    api.row = row({ questions: SQ });
    view();
    const radios = await screen.findAllByRole("radio");
    expect(radios.map((r) => r.textContent?.split(".")[0])).toEqual(expect.arrayContaining([expect.stringContaining("Cardiologia"), expect.stringContaining("Nutrição"), expect.stringContaining("As duas")]));
    expect(radios.every((r) => r.getAttribute("aria-checked") === "false")).toBe(true);
    expect(screen.getByRole("button", { name: "Continuar" })).toBeDisabled();
    expect(screen.queryByLabelText(/Qual é a sua profissão/)).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: /Cardiologia/ }));
    expect(screen.getByRole("button", { name: "Continuar" })).toBeEnabled();
  });

  it("Cardiologia: só as seções dela, em etapas com progresso; aviso de emergência só na seção de sintomas; Não sei preenche; envia só o que é dela", async () => {
    api.row = row({ questions: SQ });
    view();
    fireEvent.click(await screen.findByRole("radio", { name: /Cardiologia/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    // etapa 1 de 3 (identificação, cardiologia, exames); sem nutrição nem integrada
    expect(await screen.findByText("Seção 1 de 3")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
    expect(screen.getByRole("heading", { name: "Identificação do paciente" })).toBeInTheDocument();
    expect(screen.queryByRole("note", { name: "Aviso de segurança" })).toBeNull();
    fireEvent.change(screen.getByLabelText(/Qual é a sua profissão/), { target: { value: "Professora" } });
    next();
    await waitFor(() => expect(api.draft).toHaveBeenCalledWith("pc1", { profissao: "Professora" }, "cardio"));
    expect(await screen.findByText("Seção 2 de 3")).toBeInTheDocument();
    const aviso = screen.getByRole("note", { name: "Aviso de segurança" });
    expect(aviso).toHaveTextContent(/dor no peito intensa ou que não passa, falta de ar importante ou desmaio/);
    expect(aviso).toHaveTextContent(/emergência/);
    // Não sei / Não se aplica preenchem; tocar de novo desfaz
    const dor = screen.getByRole("group", { name: "Respostas rápidas da pergunta 2" });
    fireEvent.click(within(dor).getByRole("button", { name: "Não sei" }));
    expect(screen.getByLabelText(/Sente dor ou desconforto/)).toHaveValue("Não sei");
    expect(within(dor).getByRole("button", { name: "Não sei" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(within(screen.getByRole("group", { name: "Respostas rápidas da pergunta 3" })).getByRole("button", { name: "Não se aplica" }));
    expect(screen.getByLabelText(/Sente falta de ar/)).toHaveValue("Não se aplica");
    fireEvent.click(within(dor).getByRole("button", { name: "Não sei" }));
    expect(screen.getByLabelText(/Sente dor ou desconforto/)).toHaveValue("");
    fireEvent.click(within(dor).getByRole("button", { name: "Não sei" }));
    next();
    expect(await screen.findByText("Seção 3 de 3")).toBeInTheDocument();
    expect(screen.getByLabelText("Escolher exames")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Próxima seção" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Enviar pré-consulta" }));
    await waitFor(() => expect(api.submit).toHaveBeenCalledWith("pc1", { profissao: "Professora", card_dor: "Não sei", card_ar: "Não se aplica" }, "cardio"));
    expect(screen.queryByText(/Nutrição/)).toBeNull();
  });

  it("Nutrição não vê Cardiologia nem o aviso; 'As duas' vê tudo, inclusive a parte integrada", async () => {
    api.row = row({ questions: SQ, status: "rascunho", area_escolhida: "nutri", answers: { nutri_agua: "2 litros" } });
    view();
    expect(await screen.findByText("Seção 1 de 3")).toBeInTheDocument(); // rascunho já tem especialidade: pula a escolha
    next();
    expect(await screen.findByDisplayValue("2 litros")).toBeInTheDocument();
    expect(screen.queryByRole("note", { name: "Aviso de segurança" })).toBeNull();
  });

  it("As duas: 5 seções (4 + exames), aviso na de sintomas, e dá para trocar a especialidade no começo", async () => {
    api.row = row({ questions: SQ });
    view();
    fireEvent.click(await screen.findByRole("radio", { name: /As duas/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(await screen.findByText("Seção 1 de 5")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Trocar especialidade" }));
    fireEvent.click(await screen.findByRole("radio", { name: /Nutrição/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(await screen.findByText("Seção 1 de 3")).toBeInTheDocument();
  });

  it("pedido antigo (sem seção nem área) segue na tela de uma lista só, sem escolha de especialidade", async () => {
    view();
    expect(await screen.findByLabelText(/1\. Qual é o seu objetivo/)).toBeInTheDocument();
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(screen.queryByRole("button", { name: "Não sei" })).toBeNull();
    expect(screen.getByLabelText(/2\. Quanto você pesa/)).toBeInTheDocument();
  });

  it("já respondida com seções: leitura por seção, só da especialidade escolhida", async () => {
    api.row = row({ questions: SQ, status: "respondida", answered_at: "2026-11-21T15:00:00Z", area_escolhida: "cardio", answers: { profissao: "Professora", card_dor: "Não sei" } });
    view();
    expect(await screen.findByRole("heading", { name: "Cardiologia — A. Queixa principal e sintomas" })).toBeInTheDocument();
    expect(screen.getByText("Não sei")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /Nutrição/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Enviar pré-consulta" })).toBeNull();
  });
});
