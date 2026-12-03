import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const st = vi.hoisted(() => ({ hub: null as unknown, throws: false }));
vi.mock("@/lib/api", () => ({ getExpeditionsHub: vi.fn(async () => { if (st.throws) throw new Error("x"); return st.hub; }) }));
const { default: ExpeditionEntryCard } = await import("./ExpeditionEntryCard");

function renderIt() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={["/home"]}><Routes>
    <Route path="/home" element={<ExpeditionEntryCard />} /><Route path="/expeditions" element={<div>EXPEDICOES</div>} /></Routes></MemoryRouter></QueryClientProvider>);
}
const on = (active: unknown[], altitude = 1840) => ({ enabled: true, altitude, level: null, active, catalog: [] });
beforeEach(() => { st.throws = false; });

describe("Cartão de entrada das Expedições (Hoje e Jornada)", () => {
  it("clínica com Expedições desligadas: não aparece", async () => {
    st.hub = { enabled: false, altitude: 0, level: null, active: [], catalog: [] };
    renderIt();
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByTestId("expedition-entry")).toBeNull();
  });
  it("erro de rede: não aparece nem quebra a tela", async () => {
    st.throws = true; st.hub = null;
    renderIt();
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByTestId("expedition-entry")).toBeNull();
  });
  it("ligada com dia pendente: mostra altitude, nível e 'Subir hoje'; toque abre /expeditions", async () => {
    st.hub = on([{ participant_id: "p", today_claimed: false }]);
    renderIt();
    const c = await screen.findByTestId("expedition-entry");
    expect(c).toHaveTextContent("1.840 m · Acampamento 2 · 1 subida ativa"); expect(c).toHaveTextContent("Subir hoje");
    fireEvent.click(c);
    await waitFor(() => expect(screen.getByText("EXPEDICOES")).toBeInTheDocument());
  });
  it("sem subida: convida a explorar", async () => {
    st.hub = on([], 0);
    renderIt();
    const c = await screen.findByTestId("expedition-entry");
    expect(c).toHaveTextContent("escolha sua primeira subida"); expect(c).toHaveTextContent("Explorar");
  });
  it("tudo cumprido: 'Em dia'", async () => {
    st.hub = on([{ participant_id: "p", today_claimed: true }]);
    renderIt();
    expect(await screen.findByTestId("expedition-entry")).toHaveTextContent("Em dia");
  });
});
