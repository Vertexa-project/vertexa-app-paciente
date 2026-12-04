import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const api = vi.hoisted(() => ({
  options: null as unknown, slots: [] as unknown[],
  book: vi.fn(async (_i: unknown) => ({ id: "n1", status: "pendente" })), resched: vi.fn(async (_i: unknown) => undefined),
}));
vi.mock("@/lib/api/agenda", () => ({
  getAgendaOptions: vi.fn(async () => api.options), getAgendaSlots: vi.fn(async () => api.slots), bookAppointment: api.book, rescheduleAppointment: api.resched,
}));
vi.mock("@/components/BottomNav", () => ({ default: () => null }));
import BookAppointment from "./BookAppointment";

const opts = (o: Record<string, unknown> = {}) => ({ enabled: true, confirm_mode: "recepcao", rules: { min_notice_hours: 12, max_window_days: 60, cancel_notice_hours: 24 },
  services: [{ id: "s1", name: "Consulta", duration_min: 30, professionals: [{ id: "p1", name: "Dra. Juliana" }, { id: "p2", name: "Nutri Ana" }] }], ...o });
const slot = (iso: string, pro = "p1", name = "Dra. Juliana") => ({ starts_at: iso, ends_at: iso, professional_id: pro, professional_name: name, unit_id: null });
const view = (path = "/consultas/marcar") => render(<MemoryRouter initialEntries={[path]}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Routes>
  <Route path="/consultas/marcar" element={<BookAppointment />} /><Route path="/consultas" element={<p>TELA CONSULTAS</p>} /><Route path="/consultas/secretaria" element={<p>TELA SECRETARIA</p>} /></Routes></QueryClientProvider></MemoryRouter>);
beforeEach(() => { api.book.mockClear(); api.resched.mockClear(); api.options = opts(); api.slots = [slot("2026-12-08T13:00:00Z"), slot("2026-12-08T13:30:00Z"), slot("2026-12-09T14:00:00Z")]; });

describe("Marcar consulta (app do paciente)", () => {
  it("fluxo: serviço → profissional → dia → horário → confirmar reserva", async () => {
    view();
    fireEvent.click(await screen.findByRole("button", { name: /Consulta/ }));
    fireEvent.change(await screen.findByLabelText("Profissional"), { target: { value: "p1" } });
    const dias = await screen.findByRole("group", { name: "Dias com horário" });
    expect(dias.querySelectorAll("button")).toHaveLength(2);
    fireEvent.click(dias.querySelectorAll("button")[0]);
    fireEvent.click(await screen.findByRole("button", { name: "10:00" }));
    expect(screen.getByTestId("resumo")).toHaveTextContent("Consulta");
    expect(screen.getByTestId("resumo")).toHaveTextContent("A clínica ainda vai confirmar o horário");
    fireEvent.click(screen.getByRole("button", { name: "Confirmar agendamento" }));
    await waitFor(() => expect(api.book).toHaveBeenCalledWith({ serviceId: "s1", professionalId: "p1", startsAt: "2026-12-08T13:00:00Z", unitId: null }));
    expect(await screen.findByTestId("reserva-ok")).toHaveTextContent("A clínica vai confirmar o seu horário");
  });
  it("'Qualquer profissional' manda profissional nulo", async () => {
    view();
    fireEvent.click(await screen.findByRole("button", { name: /Consulta/ }));
    const dias = await screen.findByRole("group", { name: "Dias com horário" });
    fireEvent.click(dias.querySelectorAll("button")[1]);
    fireEvent.click(await screen.findByRole("button", { name: "11:00" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar agendamento" }));
    await waitFor(() => expect(api.book).toHaveBeenCalledWith(expect.objectContaining({ professionalId: null, startsAt: "2026-12-09T14:00:00Z" })));
  });
  it("clínica que confirma direto: mensagem de horário confirmado", async () => {
    api.options = opts({ confirm_mode: "auto" }); api.book.mockResolvedValueOnce({ id: "n1", status: "confirmado" });
    view();
    fireEvent.click(await screen.findByRole("button", { name: /Consulta/ }));
    fireEvent.click((await screen.findByRole("group", { name: "Dias com horário" })).querySelectorAll("button")[0]);
    fireEvent.click(await screen.findByRole("button", { name: "10:00" }));
    expect(screen.getByTestId("resumo")).not.toHaveTextContent("ainda vai confirmar");
    fireEvent.click(screen.getByRole("button", { name: "Confirmar agendamento" }));
    expect(await screen.findByTestId("reserva-ok")).toHaveTextContent("Seu horário está confirmado");
  });
  it("horário que outra pessoa pegou: avisa em português, limpa a escolha e recarrega os horários", async () => {
    api.book.mockRejectedValueOnce({ message: "SLOT_UNAVAILABLE" });
    view();
    fireEvent.click(await screen.findByRole("button", { name: /Consulta/ }));
    fireEvent.click((await screen.findByRole("group", { name: "Dias com horário" })).querySelectorAll("button")[0]);
    fireEvent.click(await screen.findByRole("button", { name: "10:00" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar agendamento" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Esse horário acabou de ser ocupado");
    expect(screen.queryByTestId("resumo")).toBeNull();
  });
  it("sem horário livre: oferece Falar com a secretária", async () => {
    api.slots = [];
    view();
    fireEvent.click(await screen.findByRole("button", { name: /Consulta/ }));
    expect(await screen.findByText(/Não há horário livre/)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Falar com a secretária" })[0]);
    expect(await screen.findByText("TELA SECRETARIA")).toBeInTheDocument();
  });
  it("autoagendamento desligado: não mostra serviços, só Falar com a secretária", async () => {
    api.options = { enabled: false, services: [] };
    view();
    expect(await screen.findByText(/não está liberada agora/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Consulta/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Falar com a secretária" }));
    expect(await screen.findByText("TELA SECRETARIA")).toBeInTheDocument();
  });
  it("remarcar: usa o serviço da consulta e chama remarcar com o id (não cria outra)", async () => {
    view("/consultas/marcar?remarcar=a1&servico=s1");
    fireEvent.click((await screen.findByRole("group", { name: "Dias com horário" })).querySelectorAll("button")[0]);
    fireEvent.click(await screen.findByRole("button", { name: "10:30" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar novo horário" }));
    await waitFor(() => expect(api.resched).toHaveBeenCalledWith({ id: "a1", startsAt: "2026-12-08T13:30:00Z", professionalId: null }));
    expect(api.book).not.toHaveBeenCalled();
    expect(await screen.findByTestId("reserva-ok")).toHaveTextContent("Consulta remarcada");
  });
});
