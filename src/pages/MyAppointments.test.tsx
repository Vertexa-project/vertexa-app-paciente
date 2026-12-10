import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const api = vi.hoisted(() => ({ data: null as unknown, cancel: vi.fn(async (_id: string) => undefined), confirm: vi.fn(async (_id: string) => undefined), cancelReq: vi.fn(async (_id: string) => undefined) }));
vi.mock("@/lib/api/agenda", () => ({ getMyAgenda: vi.fn(async () => api.data), cancelAppointment: api.cancel, confirmPresence: api.confirm, cancelSecretaryRequest: api.cancelReq }));
vi.mock("@/components/BottomNav", () => ({ default: () => null }));
import MyAppointments from "./MyAppointments";

const future = (days: number) => new Date(Date.now() + days * 86400000).toISOString();
const appt = (o: Record<string, unknown> = {}) => ({ id: "a1", starts_at: future(5), ends_at: future(5), status: "pendente", title: "Consulta", type: "consulta", origin: "paciente", service_id: "s1", professional_id: "p1", professional_name: "Dra. Juliana",
  unit_name: "Unidade Centro", patient_confirmed_at: null, canceled_by: null, can_cancel: true, can_reschedule: true, can_confirm: true, ...o });
const view = () => render(<MemoryRouter initialEntries={["/consultas"]}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Routes>
  <Route path="/consultas" element={<MyAppointments />} /><Route path="/consultas/marcar" element={<p>TELA MARCAR</p>} /><Route path="/consultas/secretaria" element={<p>TELA SECRETARIA</p>} /></Routes></QueryClientProvider></MemoryRouter>);
beforeEach(() => { api.cancel.mockClear(); api.confirm.mockClear(); api.cancelReq.mockClear(); });

describe("Minhas consultas (app do paciente)", () => {
  it("mostra a consulta com profissional, unidade e status em português", async () => {
    api.data = { self_booking_enabled: true, cancel_notice_hours: 24, appointments: [appt()], requests: [] };
    view();
    const card = await screen.findByTestId("minha-consulta");
    expect(card).toHaveTextContent("Dra. Juliana");
    expect(card).toHaveTextContent("Unidade Centro");
    expect(card).toHaveTextContent("Aguardando a clínica confirmar");
  });
  it("Confirmar presença chama o servidor com a consulta", async () => {
    api.data = { self_booking_enabled: true, cancel_notice_hours: 24, appointments: [appt()], requests: [] };
    view();
    fireEvent.click(await screen.findByRole("button", { name: "Confirmar presença" }));
    await waitFor(() => expect(api.confirm).toHaveBeenCalledWith("a1"));
  });
  it("Cancelar pede confirmação antes e só então cancela", async () => {
    api.data = { self_booking_enabled: true, cancel_notice_hours: 24, appointments: [appt({ can_confirm: false })], requests: [] };
    view();
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    expect(api.cancel).not.toHaveBeenCalled();
    const dlg = screen.getByRole("alertdialog");
    fireEvent.click(within(dlg).getByRole("button", { name: "Manter" }));
    expect(api.cancel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Cancelar consulta" }));
    await waitFor(() => expect(api.cancel).toHaveBeenCalledWith("a1"));
  });
  it("Remarcar abre a tela de marcar já com o serviço e o id da consulta", async () => {
    api.data = { self_booking_enabled: true, cancel_notice_hours: 24, appointments: [appt({ can_confirm: false })], requests: [] };
    view();
    fireEvent.click(await screen.findByRole("button", { name: "Remarcar" }));
    expect(await screen.findByText("TELA MARCAR")).toBeInTheDocument();
  });
  it("dentro do prazo: sem cancelar/remarcar, explica a regra e manda falar com a secretária; presença ainda pode ser confirmada", async () => {
    api.data = { self_booking_enabled: true, cancel_notice_hours: 24, appointments: [appt({ starts_at: future(0.3), can_cancel: false, can_reschedule: false })], requests: [] };
    view();
    const card = await screen.findByTestId("minha-consulta");
    expect(within(card).queryByRole("button", { name: "Cancelar" })).toBeNull();
    expect(within(card).queryByRole("button", { name: "Remarcar" })).toBeNull();
    expect(card).toHaveTextContent("pelo menos 24 horas de antecedência");
    expect(within(card).getByRole("button", { name: "Confirmar presença" })).toBeInTheDocument();
  });
  it("presença confirmada mostra a marca e some o botão", async () => {
    api.data = { self_booking_enabled: true, cancel_notice_hours: 24, appointments: [appt({ patient_confirmed_at: future(-1), can_confirm: false })], requests: [] };
    view();
    const card = await screen.findByTestId("minha-consulta");
    expect(card).toHaveTextContent("Presença confirmada");
    expect(within(card).queryByRole("button", { name: "Confirmar presença" })).toBeNull();
  });
  it("autoagendamento desligado: sem 'Marcar consulta', explica e deixa Falar com a secretária", async () => {
    api.data = { self_booking_enabled: false, cancel_notice_hours: 24, appointments: [], requests: [] };
    view();
    expect(await screen.findByText(/ainda não liberou a marcação pelo app/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Marcar consulta" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Falar com a secretária" }));
    expect(await screen.findByText("TELA SECRETARIA")).toBeInTheDocument();
  });
  it("lista pedidos à secretária com a recusa e deixa cancelar o aberto", async () => {
    api.data = { self_booking_enabled: true, cancel_notice_hours: 24, appointments: [], requests: [
      { id: "r1", status: "aberto", preferred_days: [1, 3], preferred_period: "manha", note: "cedo", service_name: "Consulta", refusal_reason: null, created_at: future(-1) },
      { id: "r2", status: "recusado", preferred_days: [], preferred_period: "qualquer", note: null, service_name: null, refusal_reason: "Sem agenda nessa semana", created_at: future(-2) }] };
    view();
    const rows = await screen.findAllByTestId("meu-pedido");
    expect(rows[0]).toHaveTextContent("Seg, Qua · Manhã");
    expect(rows[1]).toHaveTextContent("Sem agenda nessa semana");
    fireEvent.click(within(rows[0]).getByRole("button", { name: "Cancelar pedido" }));
    await waitFor(() => expect(api.cancelReq).toHaveBeenCalledWith("r1"));
  });
  it("erro do servidor ao cancelar vira texto para leigo", async () => {
    api.cancel.mockRejectedValueOnce({ message: "TOO_LATE" });
    api.data = { self_booking_enabled: true, cancel_notice_hours: 24, appointments: [appt({ can_confirm: false })], requests: [] };
    view();
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Cancelar consulta" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Já passou do prazo");
  });
});

describe("Teleconsulta no app do paciente", () => {
  const ROOM = "vertexa-" + "9a8b7c6d".repeat(8);
  const mins = (m: number) => new Date(Date.now() + m * 60000).toISOString();
  it("dentro da janela: cartão Teleconsulta com 'Entrar na sala' abrindo o Jitsi em nova aba", async () => {
    api.data = { self_booking_enabled: true, cancel_notice_hours: 24, requests: [], appointments: [appt({ starts_at: mins(10), ends_at: mins(70), can_confirm: false, can_cancel: false, can_reschedule: false, is_telemedicine: true, tele: { state: "open", opens_at: mins(-20), url: `https://meet.jit.si/${ROOM}` } })] };
    view();
    const tele = await screen.findByTestId("teleconsulta");
    expect(tele).toHaveTextContent("Teleconsulta");
    const link = within(tele).getByRole("link", { name: "Entrar na sala" });
    expect(link).toHaveAttribute("href", `https://meet.jit.si/${ROOM}`);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  });
  it("fora da janela: diz quando a sala abre e não mostra botão nem link", async () => {
    api.data = { self_booking_enabled: true, cancel_notice_hours: 24, requests: [], appointments: [appt({ starts_at: future(2), ends_at: future(2), is_telemedicine: true, tele: { state: "opens_later", opens_at: future(2) } })] };
    view();
    const tele = await screen.findByTestId("teleconsulta");
    expect(tele).toHaveTextContent("A sala abre 30 min antes da consulta");
    expect(within(tele).queryByRole("link")).toBeNull();
    expect(tele.innerHTML).not.toContain("meet.jit.si");
  });
  it("consulta sem teleconsulta (presencial ou cancelada) não mostra o cartão", async () => {
    api.data = { self_booking_enabled: true, cancel_notice_hours: 24, requests: [], appointments: [appt({ tele: null }), appt({ id: "a2", status: "desmarcado", tele: null })] };
    view();
    await screen.findAllByTestId("minha-consulta");
    expect(screen.queryByTestId("teleconsulta")).toBeNull();
  });
  it("endereço que não é do Jitsi com sala do servidor não vira link", async () => {
    api.data = { self_booking_enabled: true, cancel_notice_hours: 24, requests: [], appointments: [appt({ starts_at: mins(5), ends_at: mins(65), tele: { state: "open", opens_at: mins(-25), url: "https://evil.example/x" } })] };
    view();
    const tele = await screen.findByTestId("teleconsulta");
    expect(within(tele).queryByRole("link")).toBeNull();
  });
  it("consulta que começou há mais de 1 h mas ainda está na janela continua em 'Próximas'", async () => {
    api.data = { self_booking_enabled: true, cancel_notice_hours: 24, requests: [], appointments: [appt({ starts_at: mins(-80), ends_at: mins(20), can_confirm: false, can_cancel: false, can_reschedule: false, tele: { state: "open", opens_at: mins(-110), url: `https://meet.jit.si/${ROOM}` } })] };
    view();
    expect(await screen.findByRole("link", { name: "Entrar na sala" })).toBeInTheDocument();
  });
});


describe("Próximas consultas só com o que ainda vale (D197)", () => {
  const mins = (m: number) => new Date(Date.now() + m * 60000).toISOString();
  const none = { can_cancel: true, can_reschedule: true, can_confirm: true };
  it("em consulta: sem Confirmar presença, Cancelar nem Remarcar; mostra a situação e o cartão Teleconsulta", async () => {
    api.data = { self_booking_enabled: true, cancel_notice_hours: 24, requests: [], appointments: [appt({ situation: "em_consulta", starts_at: mins(-10), ends_at: mins(50), ...none, tele: { state: "open", opens_at: mins(-40), url: "https://meet.jit.si/vertexa-" + "ab".repeat(32) } })] };
    view();
    const card = await screen.findByTestId("minha-consulta");
    expect(card).toHaveTextContent("Em consulta");
    expect(within(card).getByTestId("teleconsulta")).toBeInTheDocument();
    for (const n of ["Confirmar presença", "Cancelar", "Remarcar"]) expect(within(card).queryByRole("button", { name: n })).toBeNull();
  });
  it("realizada, faltou e canceladas não aparecem em Próximas (ficam em Anteriores) nem têm botões", async () => {
    api.data = { self_booking_enabled: true, cancel_notice_hours: 24, requests: [], appointments: [
      appt({ id: "r", situation: "realizada", starts_at: mins(-30), ends_at: mins(30), ...none }),
      appt({ id: "f", situation: "faltou", starts_at: mins(60), ends_at: mins(120), ...none }),
      appt({ id: "c", situation: "cancelada_profissional", status: "desmarcado", starts_at: mins(300), ends_at: mins(360), ...none }),
    ] };
    view();
    await screen.findByText("Você não tem consulta marcada.");
    expect(screen.queryByTestId("minha-consulta")).toBeNull();
    expect(screen.queryByRole("button", { name: "Confirmar presença" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancelar" })).toBeNull();
    const ant = screen.getByRole("region", { name: "Consultas anteriores" });
    expect(ant).toHaveTextContent("Consulta realizada");
    expect(ant).toHaveTextContent("Não compareceu");
  });
  it("agendada que já terminou sai de Próximas; já confirmada não oferece Confirmar presença", async () => {
    api.data = { self_booking_enabled: true, cancel_notice_hours: 24, requests: [], appointments: [
      appt({ id: "old", starts_at: mins(-120), ends_at: mins(-60), ...none }),
      appt({ id: "ok", patient_confirmed_at: mins(-5), situation: "confirmada", status: "confirmado" }),
    ] };
    view();
    const cards = await screen.findAllByTestId("minha-consulta");
    expect(cards).toHaveLength(1);
    expect(within(cards[0]).queryByRole("button", { name: "Confirmar presença" })).toBeNull();
    expect(within(cards[0]).getByRole("button", { name: "Cancelar" })).toBeInTheDocument();
  });
  it("agendada futura segue com Confirmar presença e Cancelar", async () => {
    api.data = { self_booking_enabled: true, cancel_notice_hours: 24, requests: [], appointments: [appt({ situation: "agendada" })] };
    view();
    const card = await screen.findByTestId("minha-consulta");
    expect(within(card).getByRole("button", { name: "Confirmar presença" })).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Cancelar" })).toBeInTheDocument();
  });
});
