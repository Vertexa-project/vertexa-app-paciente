import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const api = vi.hoisted(() => ({ send: vi.fn(async (_i: unknown) => undefined) }));
vi.mock("@/lib/api/agenda", () => ({
  getAgendaOptions: vi.fn(async () => ({ enabled: false, services: [{ id: "s1", name: "Consulta", duration_min: 30, professionals: [] }] })), requestSecretary: api.send,
}));
vi.mock("@/components/BottomNav", () => ({ default: () => null }));
import RequestSecretary from "./RequestSecretary";

const view = (path = "/consultas/secretaria") => render(<MemoryRouter initialEntries={[path]}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Routes>
  <Route path="/consultas/secretaria" element={<RequestSecretary />} /><Route path="/consultas" element={<p>TELA CONSULTAS</p>} /></Routes></QueryClientProvider></MemoryRouter>);
beforeEach(() => api.send.mockClear());

describe("Falar com a secretária (app do paciente)", () => {
  it("envia dias, período, observação e serviço", async () => {
    view();
    await screen.findByRole("option", { name: "Consulta" });
    fireEvent.change(screen.getByLabelText(/Tipo de consulta/), { target: { value: "s1" } });
    fireEvent.click(screen.getByRole("button", { name: "Seg" }));
    fireEvent.click(screen.getByRole("button", { name: "Qua" }));
    fireEvent.click(screen.getByRole("button", { name: "Manhã" }));
    fireEvent.change(screen.getByLabelText(/Recado para a secretária/), { target: { value: " prefiro cedo " } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar pedido" }));
    await waitFor(() => expect(api.send).toHaveBeenCalledWith({ serviceId: "s1", days: [1, 3], period: "manha", note: "prefiro cedo", reason: "preferencia" }));
    expect(await screen.findByTestId("pedido-ok")).toHaveTextContent("Pedido enviado");
  });
  it("sem marcar nada vale qualquer dia, tanto faz o período e observação vazia vira nula", async () => {
    view("/consultas/secretaria?motivo=desligado");
    fireEvent.click(await screen.findByRole("button", { name: "Enviar pedido" }));
    await waitFor(() => expect(api.send).toHaveBeenCalledWith({ serviceId: null, days: [], period: "qualquer", note: null, reason: "desligado" }));
  });
  it("motivo 'sem_horario' segue para o servidor (a Recepção vê por que o pedido veio)", async () => {
    view("/consultas/secretaria?motivo=sem_horario&servico=s1");
    fireEvent.click(await screen.findByRole("button", { name: "Enviar pedido" }));
    await waitFor(() => expect(api.send).toHaveBeenCalledWith(expect.objectContaining({ reason: "sem_horario", serviceId: "s1" })));
  });
  it("limite de pedidos abertos vira frase para leigo", async () => {
    api.send.mockRejectedValueOnce({ message: "TOO_MANY_REQUESTS" });
    view();
    fireEvent.click(await screen.findByRole("button", { name: "Enviar pedido" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Você já tem 3 pedidos abertos");
  });
});
