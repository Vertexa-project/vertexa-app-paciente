import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

const api = vi.hoisted(() => ({ data: null as unknown, report: vi.fn(async () => undefined), send: vi.fn(async () => undefined) }));
vi.mock("@/lib/api/medication", () => ({
  getMyMedications: vi.fn(async () => api.data),
  confirmMedApplication: api.report,
  reportMedication: api.send,
  getMedToday: vi.fn(async () => ({ enabled: false })),
}));
vi.mock("@/components/BottomNav", () => ({ default: () => null }));
import MyMedications from "./MyMedications";

const view = () => render(<MemoryRouter><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MyMedications /></QueryClientProvider></MemoryRouter>);
const base = { enabled: true, today: "2026-12-04", items: [], reports: [], upcoming: [], recent: [] };
beforeEach(() => { api.report.mockClear(); api.send.mockClear(); });

describe("Meus medicamentos (app do paciente)", () => {
  it("lista o que a equipe receitou; dose vazia fica 'Dose não informada'; suspenso avisa", async () => {
    api.data = { ...base, items: [
      { id: "1", name: "Tirzepatida", kind: "medication", status: "active", dose: 5, unit: "mg", route: "subcutânea", frequency: "1x por semana", valid_from: null, valid_to: null, suspended_reason: null },
      { id: "2", name: "Ozempic", kind: "medication", status: "suspended", dose: null, unit: null, route: null, frequency: null, valid_from: null, valid_to: null, suspended_reason: "náusea" },
    ] };
    view();
    const items = await screen.findAllByTestId("meu-medicamento");
    expect(items[0]).toHaveTextContent("5 mg · subcutânea · 1x por semana");
    expect(items[0]).toHaveTextContent("Em uso");
    expect(items[1]).toHaveTextContent("Dose não informada");
    expect(items[1]).toHaveTextContent("Suspenso");
    expect(items[1]).toHaveTextContent("Sua equipe suspendeu: náusea");
  });
  it("próxima aplicação vencida: 'Informar que apliquei' envia o relato daquela aplicação", async () => {
    api.data = { ...base, upcoming: [{ id: "a1", name: "Tirzepatida", scheduled_on: "2026-12-01", place: "clinic", late: true, days_late: 3, reported: false, reported_on: null }] };
    view();
    const row = await screen.findByTestId("proxima");
    expect(row).toHaveTextContent("Atrasada há 3 dias");
    fireEvent.click(screen.getByRole("button", { name: "Informar que apliquei" }));
    await waitFor(() => expect(api.report).toHaveBeenCalledWith("a1"));
  });
  it("já avisou: mostra que a equipe vai conferir e não oferece o botão de novo; aplicação futura não tem botão", async () => {
    api.data = { ...base, upcoming: [
      { id: "a1", name: "Tirzepatida", scheduled_on: "2026-12-04", place: "clinic", late: false, days_late: 0, reported: true, reported_on: "2026-12-04" },
      { id: "a2", name: "Tirzepatida", scheduled_on: "2026-12-11", place: "clinic", late: false, days_late: 0, reported: false, reported_on: null },
    ] };
    view();
    const rows = await screen.findAllByTestId("proxima");
    expect(rows[0]).toHaveTextContent("Você avisou em 04/12/2026. Sua equipe vai conferir.");
    expect(rows[1]).toHaveTextContent("Prevista");
    expect(screen.queryByRole("button", { name: "Informar que apliquei" })).toBeNull();
  });
  it("clínica sem o aviso ligado: sem botão e com o motivo", async () => {
    api.data = { ...base, enabled: false, upcoming: [{ id: "a1", name: "Tirzepatida", scheduled_on: "2026-12-01", place: "home", late: true, days_late: 3, reported: false, reported_on: null }] };
    view();
    await screen.findByTestId("proxima");
    expect(screen.queryByRole("button", { name: "Informar que apliquei" })).toBeNull();
    expect(screen.getByText(/ainda não liberou o aviso de aplicação/)).toBeInTheDocument();
  });
  it("conta um medicamento: dose é opcional e não é preenchida sozinha; dose sem unidade é recusada", async () => {
    api.data = { ...base, reports: [{ id: "r1", name: "Metformina", dose: null, unit: null, frequency: null, created_at: "2026-12-03T10:00:00Z" }] };
    view();
    expect(await screen.findByTestId("relato-meu")).toHaveTextContent("Aguardando a sua equipe conferir");
    fireEvent.click(screen.getByRole("button", { name: /Contar um medicamento que uso/ }));
    fireEvent.change(screen.getByLabelText(/Nome/), { target: { value: "Ozempic" } });
    fireEvent.change(screen.getByLabelText(/Dose \(se souber\)/), { target: { value: "0,5" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/unidade/);
    expect(api.send).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/^Unidade/), { target: { value: "mg" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(api.send).toHaveBeenCalledWith({ name: "Ozempic", kind: "medication", dose: 0.5, unit: "mg", frequency: null }));
  });
  it("sem nada: textos claros", async () => {
    api.data = base;
    view();
    expect(await screen.findByText(/Nenhuma aplicação marcada/)).toBeInTheDocument();
    expect(screen.getByText(/ainda não registrou medicamentos/)).toBeInTheDocument();
  });
});
