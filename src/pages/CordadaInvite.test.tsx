import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const st = vi.hoisted(() => ({ preview: null as unknown, respond: vi.fn(), respondErr: null as unknown, seen: vi.fn() }));
vi.mock("@/lib/api", () => ({
  previewCordadaInvite: vi.fn(async (c: string) => { st.seen(c); return st.preview; }),
  respondCordadaInvite: (...a: unknown[]) => { st.respond(...a); return st.respondErr ? Promise.reject(st.respondErr) : Promise.resolve({ accepted: a[0], cordada_id: "c7" }); },
}));
const { default: CordadaInvite } = await import("./CordadaInvite");

const open = { found: true, state: "aberta", cordada_id: "c7", members: 2, max_members: 4, expedition: { id: "e1", slug: "habito-21", title: "Hábito 21", cover_url: null, duration_days: 21, goal_meters: 2100 }, leader: { nickname: "Cao Alpino", avatar_key: "lobo" } };
function Where() { const l = useLocation(); return <div data-testid="where">{l.pathname + l.search}</div>; }
function renderIt() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={["/expeditions/convite/ABCD2345"]}><Routes>
    <Route path="/expeditions/convite/:codigo" element={<CordadaInvite />} /><Route path="/expeditions" element={<div>ABAS</div>} /><Route path="/expeditions/cordada/:cordadaId" element={<div>CORDADA</div>} /></Routes><Where /></MemoryRouter></QueryClientProvider>);
}
beforeEach(() => { st.preview = open; st.respond.mockClear(); st.respondErr = null; st.seen.mockClear(); });

describe("Convite por link (/expeditions/convite/:codigo)", () => {
  it("mostra a expedição, quem convidou (só apelido e avatar) e as vagas", async () => {
    renderIt();
    expect(await screen.findByTestId("invite-leader")).toHaveTextContent("Cao Alpino");
    expect(st.seen).toHaveBeenCalledWith("ABCD2345");
    expect(screen.getByTestId("invite-preview")).toHaveTextContent("Hábito 21"); expect(screen.getByTestId("invite-preview")).toHaveTextContent("2 de até 4 pessoas");
    expect(document.querySelector('[data-avatar="lobo"]')).not.toBeNull();
  });
  it("aceitar usa o código, entra e abre a cordada", async () => {
    renderIt();
    fireEvent.click(await screen.findByTestId("invite-accept"));
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/expeditions/cordada/c7"));
    expect(st.respond).toHaveBeenCalledWith(true, { code: "ABCD2345" });
  });
  it("'Agora não' recusa e volta para as cordadas", async () => {
    renderIt();
    fireEvent.click(await screen.findByTestId("invite-decline"));
    await waitFor(() => expect(st.respond).toHaveBeenCalledWith(false, { code: "ABCD2345" }));
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/expeditions?aba=cordadas"));
  });
  it.each([["cheia", "completa"], ["encerrada", "encerrada"], ["fora_da_janela", "não está aberta"], ["ja_membro", "já faz parte"], ["ja_sobe", "já está subindo"]])("estado %s: explica e não deixa entrar", async (state, text) => {
    st.preview = { ...open, state };
    renderIt();
    expect(await screen.findByTestId("invite-blocked")).toHaveTextContent(text);
    expect(screen.queryByTestId("invite-accept")).toBeNull();
  });
  it("código de outra clínica ou inexistente: 'não está disponível', sem vazar nada", async () => {
    st.preview = { found: false, state: "indisponivel" };
    renderIt();
    expect(await screen.findByTestId("invite-blocked")).toHaveTextContent("não está disponível para você");
    expect(screen.queryByTestId("invite-preview")).toBeNull();
  });
  it("recusa do servidor ao aceitar aparece na tela", async () => {
    st.respondErr = { hint: "CORDADA_FULL", message: "x" };
    renderIt();
    fireEvent.click(await screen.findByTestId("invite-accept"));
    expect(await screen.findByRole("alert")).toHaveTextContent("completa");
    expect(screen.getByTestId("where")).toHaveTextContent("/expeditions/convite/ABCD2345");
  });
});
