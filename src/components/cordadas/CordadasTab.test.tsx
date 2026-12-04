import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const st = vi.hoisted(() => ({ unread: { community: 0, cordadas: [] as Array<{ cordada_id: string; count: number }>, total: 0 }, data: null as unknown, respond: vi.fn(), create: vi.fn(), update: vi.fn(), respondErr: null as unknown, createErr: null as unknown }));
vi.mock("@/lib/api", () => ({
  getMuralUnread: vi.fn(async () => st.unread),
  getMyCordadas: vi.fn(async () => st.data),
  respondCordadaInvite: (...a: unknown[]) => { st.respond(...a); return st.respondErr ? Promise.reject(st.respondErr) : Promise.resolve({ accepted: (a[0] as boolean), cordada_id: "c9" }); },
  createCordada: (...a: unknown[]) => { st.create(...a); return st.createErr ? Promise.reject(st.createErr) : Promise.resolve({ cordada_id: "cNew", invite_code: "ABCD2345", expedition_id: "x" }); },
  updateCommunityProfile: (...a: unknown[]) => { st.update(...a); return Promise.resolve({}); },
}));
const { default: CordadasTab } = await import("./CordadasTab");

const profile = { nickname: "Pico Azul", avatar_key: "urso", accepts_invites: true, avatars: [] };
const base = { limits: { min: 2, max: 4, weekly_protections: 1 }, profile, cordadas: [], invites: [] };
const exp = { id: "e1", slug: "habito-21", title: "Hábito 21", cover_url: null, duration_days: 21 };
const cat = (o: Record<string, unknown>) => ({ id: "e1", slug: "habito-21", title: "Hábito 21", kind: "sempre", duration_days: 21, goal_meters: 2100, mode: "ambos", window_start: null, window_end: null, season_label: null, description: null, cover_url: null, from_clinic: false, status: "aberta", joined: false, climbing: 3, ...o });
function Where() { const l = useLocation(); return <div data-testid="where">{l.pathname}</div>; }
function renderIt(catalog = [cat({})]) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={["/expeditions"]}><Routes>
    <Route path="/expeditions" element={<CordadasTab catalog={catalog as never} />} /><Route path="/expeditions/cordada/:cordadaId" element={<div>CORDADA</div>} /></Routes><Where /></MemoryRouter></QueryClientProvider>);
}
beforeEach(() => { st.unread = { community: 0, cordadas: [], total: 0 }; st.data = base; st.respond.mockClear(); st.create.mockClear(); st.update.mockClear(); st.respondErr = null; st.createErr = null; });

describe("Aba Cordadas", () => {
  it("mostra o perfil de comunidade (apelido, avatar, aceita convites) e o estado vazio com os limites", async () => {
    renderIt();
    expect(await screen.findByTestId("profile-nick")).toHaveTextContent("Pico Azul");
    expect(screen.getByTestId("profile-accepts")).toHaveTextContent("Aceita convites");
    expect(screen.getByTestId("profile-card").querySelector('[data-avatar="urso"]')).not.toBeNull();
    expect(screen.getByTestId("cordadas-empty")).toHaveTextContent("de 2 a 4 pessoas");
  });
  it("convite recebido: só apelido e avatar de quem convidou; aceitar entra e abre a cordada", async () => {
    st.data = { ...base, invites: [{ invite_id: "i1", cordada_id: "c9", created_at: "2026-12-03", expedition: exp, from: { nickname: "Cao Alpino", avatar_key: "lobo" }, members: 2 }] };
    renderIt();
    const card = await screen.findByTestId("invite-card");
    expect(within(card).getByTestId("invite-from")).toHaveTextContent("Cao Alpino");
    expect(card).toHaveTextContent("Hábito 21"); expect(card).toHaveTextContent("2 na cordada");
    fireEvent.click(within(card).getByRole("button", { name: "Aceitar" }));
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/expeditions/cordada/c9"));
    expect(st.respond).toHaveBeenCalledWith(true, { invite: "i1" });
  });
  it("recusar o convite fica na aba e não abre cordada", async () => {
    st.data = { ...base, invites: [{ invite_id: "i1", cordada_id: "c9", created_at: "2026-12-03", expedition: exp, from: { nickname: "Cao Alpino", avatar_key: "lobo" }, members: 2 }] };
    renderIt();
    fireEvent.click(await screen.findByRole("button", { name: "Recusar" }));
    await waitFor(() => expect(st.respond).toHaveBeenCalledWith(false, { invite: "i1" }));
    expect(screen.getByTestId("where")).toHaveTextContent("/expeditions");
    expect(screen.getByTestId("where")).not.toHaveTextContent("cordada");
  });
  it("convite que o servidor recusa mostra o motivo", async () => {
    st.data = { ...base, invites: [{ invite_id: "i1", cordada_id: "c9", created_at: "2026-12-03", expedition: exp, from: { nickname: "Cao", avatar_key: "lobo" }, members: 4 }] };
    st.respondErr = { hint: "CORDADA_FULL", message: "x" };
    renderIt();
    fireEvent.click(await screen.findByRole("button", { name: "Aceitar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("completa");
  });
  it("lista as cordadas com quem já subiu hoje e abre a cordada", async () => {
    st.data = { ...base, cordadas: [{ cordada_id: "c1", status: "ativa", role: "leader", expedition: exp, members: 3, up_today: 2, my_today: "subiu" }] };
    renderIt();
    const card = await screen.findByTestId("cordada-card");
    expect(card).toHaveTextContent("3 pessoas"); expect(card).toHaveTextContent("2 de 3 já subiram hoje");
    expect(within(card).getByLabelText("Seu dia está cumprido")).toBeInTheDocument();
    fireEvent.click(card);
    expect(screen.getByTestId("where")).toHaveTextContent("/expeditions/cordada/c1");
  });
  it("Montar uma cordada: só expedições abertas que aceitam cordada e ainda não subidas; cria e abre a cordada", async () => {
    renderIt([cat({ id: "e1" }), cat({ id: "e2", slug: "primeira-trilha", title: "Primeira Trilha", mode: "solo" }), cat({ id: "e3", title: "Natal", joined: true }), cat({ id: "e4", title: "Mães", mode: "cordada", status: "em_breve" }), cat({ id: "e5", title: "Cume Coletivo", mode: "cordada" })]);
    fireEvent.click(await screen.findByTestId("create-cordada"));
    const items = screen.getAllByTestId("pick-item");
    expect(items.map((i) => i.textContent)).toEqual([expect.stringContaining("Hábito 21"), expect.stringContaining("Cume Coletivo")]);
    fireEvent.click(items[1]);
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/expeditions/cordada/cNew"));
    expect(st.create).toHaveBeenCalledWith("e5");
  });
  it("sem expedição disponível para cordada: avisa", async () => {
    renderIt([cat({ mode: "solo" })]);
    fireEvent.click(await screen.findByTestId("create-cordada"));
    expect(screen.getByTestId("pick-empty")).toBeInTheDocument();
  });
  it("editar perfil: apelido, avatar e aceitar convites (sim/não) vão para o servidor", async () => {
    renderIt();
    fireEvent.click(await screen.findByTestId("profile-card"));
    const sheet = screen.getByTestId("profile-sheet");
    fireEvent.change(within(sheet).getByTestId("nick-input"), { target: { value: "Neve Alta" } });
    fireEvent.click(within(sheet).getByRole("radio", { name: "Gorila · Boxe" }));
    fireEvent.click(within(sheet).getByTestId("accepts-switch"));
    expect(within(sheet).getByTestId("accepts-switch")).toHaveAttribute("aria-checked", "false");
    fireEvent.click(within(sheet).getByTestId("profile-save"));
    await waitFor(() => expect(st.update).toHaveBeenCalledWith({ nickname: "Neve Alta", avatarKey: "gorila", acceptsInvites: false }));
    await waitFor(() => expect(screen.queryByTestId("profile-sheet")).toBeNull());
  });
  it("apelido inválido bloqueia o salvar", async () => {
    renderIt();
    fireEvent.click(await screen.findByTestId("profile-card"));
    fireEvent.change(screen.getByTestId("nick-input"), { target: { value: "a@b" } });
    expect(screen.getByTestId("profile-save")).toBeDisabled();
  });
  it("erro de rede: mensagem e tentar de novo", async () => {
    st.data = null;
    renderIt();
    expect(await screen.findByText("Não foi possível carregar as cordadas.")).toBeInTheDocument();
  });
  it("cada cordada mostra quantas mensagens novas tem no mural (só dentro do app)", async () => {
    st.data = { ...base, cordadas: [{ cordada_id: "c1", status: "ativa", role: "leader", expedition: exp, members: 2, up_today: 1, my_today: "nao_subiu" }, { cordada_id: "c2", status: "ativa", role: "member", expedition: exp, members: 3, up_today: 0, my_today: null }] };
    st.unread = { community: 0, cordadas: [{ cordada_id: "c1", count: 2 }], total: 2 };
    renderIt();
    const cards = await screen.findAllByTestId("cordada-card");
    await waitFor(() => expect(within(cards[0]).getByTestId("cordada-new")).toHaveTextContent("2 mensagens novas no mural"));
    expect(within(cards[1]).queryByTestId("cordada-new")).toBeNull();
  });
});
