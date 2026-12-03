import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const st = vi.hoisted(() => ({ hub: null as unknown, joinErr: null as unknown, join: vi.fn() }));
vi.mock("@/lib/api", () => ({
  getExpeditionsHub: vi.fn(async () => st.hub),
  joinExpedition: (...a: unknown[]) => { st.join(...a); if (st.joinErr) return Promise.reject(st.joinErr); return Promise.resolve({ participant_id: "p" }); },
}));
const { default: ExpeditionDetail } = await import("./ExpeditionDetail");

const base = { id: "nat", slug: "natal", title: "Expedição Natal", kind: "temporada", duration_days: 24, goal_meters: 2400, mode: "ambos", window_start: "2026-12-01", window_end: "2026-12-24",
  season_label: "1 a 24/12", description: "Suba até o cume do Natal.", cover_url: null, from_clinic: false, status: "aberta", joined: false, climbing: 46 };
const hubWith = (o: Record<string, unknown>) => ({ enabled: true, altitude: 0, level: null, active: [], catalog: [{ ...base, ...o }] });
function Where() { const l = useLocation(); return <div data-testid="where">{l.pathname}</div>; }
function renderIt() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={["/expeditions/nat"]}>
    <Routes><Route path="/expeditions/:id" element={<ExpeditionDetail />} /><Route path="/expeditions/:id/day" element={<div>DIA</div>} /></Routes><Where /></MemoryRouter></QueryClientProvider>);
}
beforeEach(() => { st.hub = hubWith({}); st.joinErr = null; st.join.mockClear(); });

describe("Detalhe da expedição", () => {
  it("mostra capa, título, dias, metros até o cume, quantos sobem e a regra do dia", async () => {
    renderIt();
    expect(await screen.findByRole("heading", { name: "Expedição Natal" })).toBeInTheDocument();
    const stats = screen.getByTestId("detail-stats");
    expect(stats).toHaveTextContent("24"); expect(stats).toHaveTextContent("2.400 m"); expect(stats).toHaveTextContent("46");
    expect(screen.getByTestId("detail-rule")).toHaveTextContent("Cada dia cumprido · +100 m");
    expect(screen.getByTestId("detail-rule")).toHaveTextContent("No máximo 100 m por dia");
    expect(document.querySelector("img")?.getAttribute("src")).toBe("/expeditions/natal.webp");
  });
  it("'Escolher como subir' abre as opções; cordada aparece como em breve", async () => {
    renderIt();
    fireEvent.click(await screen.findByTestId("detail-cta"));
    expect(screen.getByRole("dialog", { name: "Como você quer subir?" })).toBeInTheDocument();
    expect(screen.getByText("Subir sozinho")).toBeInTheDocument();
    expect(screen.getByTestId("mode-cordada")).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByTestId("mode-cordada")).toHaveTextContent("Em breve");
  });
  it("'Começar sozinho' entra (modo solo) e abre a tela do dia", async () => {
    renderIt();
    fireEvent.click(await screen.findByTestId("detail-cta"));
    fireEvent.click(screen.getByRole("button", { name: "Começar sozinho" }));
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/expeditions/nat/day"));
    expect(st.join).toHaveBeenCalledWith("nat", "solo");
  });
  it("recusa do servidor aparece na tela e não navega", async () => {
    st.joinErr = { hint: "OTHER_CLINIC", message: "x" };
    renderIt();
    fireEvent.click(await screen.findByTestId("detail-cta"));
    fireEvent.click(screen.getByRole("button", { name: "Começar sozinho" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("outra clínica");
    expect(screen.getByTestId("where")).toHaveTextContent("/expeditions/nat");
  });
  it("já subindo: botão leva ao dia de hoje", async () => {
    st.hub = hubWith({ joined: true });
    renderIt();
    fireEvent.click(await screen.findByRole("button", { name: "Ver o dia de hoje" }));
    expect(screen.getByTestId("where")).toHaveTextContent("/expeditions/nat/day");
  });
  it("em breve: botão desligado com a data", async () => {
    st.hub = hubWith({ status: "em_breve", window_start: "2027-01-01" });
    renderIt();
    const b = await screen.findByTestId("detail-cta");
    expect(b).toBeDisabled(); expect(b).toHaveTextContent("Começa em 01/01");
  });
  it("só de cordada: botão desligado", async () => {
    st.hub = hubWith({ mode: "cordada" });
    renderIt();
    const b = await screen.findByTestId("detail-cta");
    expect(b).toBeDisabled(); expect(b).toHaveTextContent("cordada");
  });
  it("expedição da clínica leva o selo 'Da sua clínica'", async () => {
    st.hub = hubWith({ from_clinic: true, kind: "clinica" });
    renderIt();
    expect(await screen.findByTestId("detail-badge")).toHaveTextContent("Da sua clínica · 1 a 24/12");
  });
  it("expedição que não existe para a paciente", async () => {
    st.hub = { enabled: true, altitude: 0, level: null, active: [], catalog: [] };
    renderIt();
    expect(await screen.findByTestId("detail-missing")).toBeInTheDocument();
  });
});
