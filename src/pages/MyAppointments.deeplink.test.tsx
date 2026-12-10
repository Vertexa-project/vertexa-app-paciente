import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const api = vi.hoisted(() => ({ data: null as unknown }));
vi.mock("@/lib/api/agenda", () => ({ getMyAgenda: vi.fn(async () => api.data), cancelAppointment: vi.fn(), confirmPresence: vi.fn(), cancelSecretaryRequest: vi.fn() }));
vi.mock("@/components/BottomNav", () => ({ default: () => null }));
import MyAppointments from "./MyAppointments";

const future = (days: number) => new Date(Date.now() + days * 86400000).toISOString();
const appt = (o: Record<string, unknown> = {}) => ({ id: "a1", starts_at: future(5), ends_at: future(5), status: "pendente", title: "Consulta", type: "consulta", origin: "paciente", service_id: "s1", professional_id: "p1", professional_name: "Dra. Juliana",
  unit_name: "Unidade Centro", patient_confirmed_at: null, canceled_by: null, can_cancel: true, can_reschedule: true, can_confirm: true, ...o });
const view = (url: string) => render(<MemoryRouter initialEntries={[url]}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Routes><Route path="/consultas" element={<MyAppointments />} /></Routes></QueryClientProvider></MemoryRouter>);

describe("Minhas consultas abre na consulta do aviso (/consultas?consulta=ID)", () => {
  it("destaca a consulta do aviso, com Confirmar presença à mão, e rola até ela", async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    api.data = { self_booking_enabled: true, cancel_notice_hours: 24, appointments: [appt({ id: "a1" }), appt({ id: "a2", starts_at: future(8), professional_name: "Dr. Paulo" })], requests: [] };
    view("/consultas?consulta=a2");
    const cards = await screen.findAllByTestId("minha-consulta");
    expect(cards).toHaveLength(2);
    const alvo = cards.find((c) => c.getAttribute("data-destaque") === "true") as HTMLElement;
    expect(alvo).toHaveTextContent("Dr. Paulo");
    expect(within(alvo).getByRole("button", { name: "Confirmar presença" })).toBeInTheDocument();
    expect(cards.filter((c) => c.getAttribute("data-destaque") === "true")).toHaveLength(1);
    expect(scroll).toHaveBeenCalled();
  });
  it("sem o parâmetro (ou com consulta que não existe) nada fica destacado", async () => {
    api.data = { self_booking_enabled: true, cancel_notice_hours: 24, appointments: [appt()], requests: [] };
    const a = view("/consultas");
    expect((await screen.findByTestId("minha-consulta")).getAttribute("data-destaque")).toBe("false");
    a.unmount();
    view("/consultas?consulta=nao-existe");
    expect((await screen.findByTestId("minha-consulta")).getAttribute("data-destaque")).toBe("false");
  });
});
