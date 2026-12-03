import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const st = vi.hoisted(() => ({ data: null as unknown, hold: vi.fn(), cheer: vi.fn(), leave: vi.fn(), invite: vi.fn(), holdErr: null as unknown, invitable: [] as unknown[] }));
vi.mock("@/lib/api", () => ({
  getCordada: vi.fn(async () => st.data),
  holdRope: (...a: unknown[]) => { st.hold(...a); return st.holdErr ? Promise.reject(st.holdErr) : Promise.resolve({ protected: true, day: "2026-12-03", completed: false, streak: 1 }); },
  sendCordadaIncentive: (...a: unknown[]) => { st.cheer(...a); return Promise.resolve({ sent: true, total_sent: 1 }); },
  leaveCordada: (...a: unknown[]) => { st.leave(...a); return Promise.resolve({ left: true }); },
  listInvitablePatients: vi.fn(async () => st.invitable),
  listMural: vi.fn(async () => ({ items: [{ id: "m1", scope: "cordada", body: "Bora, cordada!", created_at: new Date().toISOString(), is_mine: false, author: { handle: "h", nickname: "Pico Azul", avatar_key: "raposa" }, reactions: [] }], has_more: false, next_before_at: null, next_before_id: null })),
  postMural: vi.fn(), reactMural: vi.fn(), deleteMural: vi.fn(), reportMural: vi.fn(), markMuralRead: vi.fn(async () => ({ read: true })), getMuralUnread: vi.fn(async () => ({ community: 0, cordadas: [], total: 0 })),
  inviteToCordada: (...a: unknown[]) => { st.invite(...a); return Promise.resolve({ invite_id: "i", nickname: "Gabi Cume", avatar_key: "aguia" }); },
}));
const { default: CordadaDetail } = await import("./CordadaDetail");

const member = (o: Record<string, unknown>) => ({ member_id: "m", nickname: "X", avatar_key: "tigre", role: "member", is_me: false, today: "nao_subiu", yesterday: null, can_hold_today: false, can_hold_yesterday: false, can_cheer: true, cheered_today: false, ...o });
const detail = (o: Record<string, unknown> = {}) => ({
  cordada_id: "c1", status: "ativa", role: "leader", is_leader: true, today: "2026-12-03", expedition: { id: "e1", slug: "habito-21", title: "Hábito 21", cover_url: null, total_days: 21, goal_meters: 2100 }, invite_code: "ABCD2345",
  limits: { min: 2, max: 4, weekly_protections: 1 }, members_count: 3, up_today: 2, streak: 4, protection: { week_start: "2026-11-30", available_today: true, available_yesterday: true, used_this_week: 0 },
  members: [member({ member_id: "m1", nickname: "Cao Alpino", role: "leader", is_me: true, today: "subiu", can_cheer: false }), member({ member_id: "m2", nickname: "Pico Azul", today: "subiu" }),
    member({ member_id: "m3", nickname: "Fê da Neve", today: "nao_subiu", yesterday: "nao_subiu", can_hold_today: true, can_hold_yesterday: true })],
  pending_invites: [{ invite_id: "i1", nickname: "Hugo Base", avatar_key: "leao", created_at: "2026-12-03" }], ...o });
function Where() { const l = useLocation(); return <div data-testid="where">{l.pathname + l.search}</div>; }
function renderIt() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={["/expeditions/cordada/c1"]}><Routes>
    <Route path="/expeditions/cordada/:cordadaId" element={<CordadaDetail />} /><Route path="/expeditions" element={<div>ABAS</div>} /><Route path="/expeditions/:id/day" element={<div>DIA</div>} /></Routes><Where /></MemoryRouter></QueryClientProvider>);
}
beforeEach(() => { st.data = detail(); st.hold.mockClear(); st.cheer.mockClear(); st.leave.mockClear(); st.invite.mockClear(); st.holdErr = null; st.invitable = []; });

describe("Tela da cordada", () => {
  it("mostra quem já subiu hoje (2 de 3), cada membro só com apelido, avatar e situação, e a sequência da cordada", async () => {
    renderIt();
    expect(await screen.findByTestId("up-today")).toHaveTextContent("2 de 3");
    expect(screen.getByTestId("cordada-summary")).toHaveTextContent("2 de 3 já subiram hoje");
    expect(screen.getByTestId("streak")).toHaveTextContent("4 dias seguidos da cordada");
    const rows = screen.getAllByTestId("member-row");
    expect(rows.map((r) => r.getAttribute("data-today"))).toEqual(["subiu", "subiu", "nao_subiu"]);
    expect(within(rows[2]).getByTestId("member-status")).toHaveTextContent("Ainda não subiu");
    expect(rows[0]).toHaveTextContent("Líder da cordada"); expect(rows[0]).toHaveTextContent("você");
    expect(screen.getByTestId("members").querySelectorAll("[data-avatar]")).toHaveLength(3);
  });
  it("segurar a corda: o botão só aparece para quem pode ser segurado e manda hoje (sem data) ao servidor", async () => {
    renderIt();
    await screen.findByTestId("members");
    expect(screen.getAllByTestId("hold-today")).toHaveLength(1);
    fireEvent.click(screen.getByTestId("hold-today"));
    await waitFor(() => expect(st.hold).toHaveBeenCalledWith("c1", "m3", undefined));
    expect(await screen.findByTestId("cordada-note")).toHaveTextContent("segurou a corda");
  });
  it("segurar o dia de ontem manda a data de ontem", async () => {
    renderIt();
    fireEvent.click(await screen.findByTestId("hold-yesterday"));
    await waitFor(() => expect(st.hold).toHaveBeenCalledWith("c1", "m3", "2026-12-02"));
  });
  it("proteção da semana já usada: sem botão e o aviso diz 'já usada'", async () => {
    st.data = detail({ protection: { week_start: "2026-11-30", available_today: false, available_yesterday: false, used_this_week: 1 }, members: [member({ member_id: "m1", is_me: true, role: "leader", today: "subiu", can_cheer: false }), member({ member_id: "m3", nickname: "Fê", today: "nao_subiu" })] });
    renderIt();
    expect(await screen.findByTestId("protection-card")).toHaveTextContent("já usada");
    expect(screen.queryByTestId("hold-today")).toBeNull();
  });
  it("recusa do servidor (limite semanal) aparece na tela", async () => {
    st.holdErr = { hint: "WEEK_LIMIT", message: "x" };
    renderIt();
    fireEvent.click(await screen.findByTestId("hold-today"));
    expect(await screen.findByRole("alert")).toHaveTextContent("proteção desta semana");
  });
  it("dar força: manda o incentivo ao colega", async () => {
    renderIt();
    const rows = await screen.findAllByTestId("member-row");
    fireEvent.click(within(rows[1]).getByTestId("cheer"));
    await waitFor(() => expect(st.cheer).toHaveBeenCalledWith("c1", "m2"));
  });
  it("líder vê o convite: 1 vaga, código, compartilhar, WhatsApp e a lista de quem aceita convites (só apelido e avatar)", async () => {
    st.invitable = [{ handle: "h1", nickname: "Gabi Cume", avatar_key: "aguia" }];
    renderIt();
    expect(await screen.findByTestId("pending-invites")).toHaveTextContent("Hugo Base");
    fireEvent.click(screen.getByTestId("open-invite"));
    expect(screen.getByTestId("open-invite")).toHaveTextContent("1 vaga");
    expect(screen.getByTestId("invite-code")).toHaveTextContent("ABCD2345");
    expect(screen.getByTestId("whatsapp-invite").getAttribute("href")).toContain("https://wa.me/?text=");
    expect(decodeURIComponent(screen.getByTestId("whatsapp-invite").getAttribute("href") as string)).toContain("/expeditions/convite/ABCD2345");
    const item = await screen.findByTestId("invitable-item");
    expect(item).toHaveTextContent("Gabi Cume");
    fireEvent.click(within(item).getByRole("button", { name: "Convidar" }));
    await waitFor(() => expect(st.invite).toHaveBeenCalledWith("c1", "h1"));
    expect(await screen.findByTestId("invite-note")).toHaveTextContent("Convite enviado para Gabi Cume");
  });
  it("copiar o link usa a área de transferência", async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    renderIt();
    fireEvent.click(await screen.findByTestId("open-invite"));
    fireEvent.click(screen.getByTestId("copy-invite"));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringContaining("/expeditions/convite/ABCD2345")));
    expect(await screen.findByTestId("invite-note")).toHaveTextContent("Link copiado");
  });
  it("membro que não é líder: sem botão de convidar, sem código", async () => {
    st.data = detail({ is_leader: false, role: "member", invite_code: null, pending_invites: [] });
    renderIt();
    await screen.findByTestId("members");
    expect(screen.queryByTestId("open-invite")).toBeNull(); expect(screen.queryByTestId("pending-invites")).toBeNull();
  });
  it("cordada completa (4 de 4): avisa em vez de convidar", async () => {
    st.data = detail({ members_count: 4 });
    renderIt();
    expect(await screen.findByTestId("cordada-full")).toBeInTheDocument();
  });
  it("sair da cordada pede confirmação e volta para as cordadas", async () => {
    renderIt();
    fireEvent.click(await screen.findByTestId("leave-cordada"));
    expect(screen.getByTestId("leave-sheet")).toHaveTextContent("A liderança passa");
    fireEvent.click(screen.getByTestId("leave-confirm"));
    await waitFor(() => expect(st.leave).toHaveBeenCalledWith("c1"));
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/expeditions?aba=cordadas"));
  });
  it("cordada concluída: comemora e esconde proteção, convite e sair", async () => {
    st.data = detail({ status: "concluida" });
    renderIt();
    expect(await screen.findByTestId("cordada-summary")).toHaveTextContent("chegou inteira ao cume");
    expect(screen.queryByTestId("protection-card")).toBeNull(); expect(screen.queryByTestId("leave-cordada")).toBeNull(); expect(screen.queryByTestId("open-invite")).toBeNull();
  });
  it("sem acesso (não é da cordada): mensagem e voltar", async () => {
    st.data = null;
    renderIt();
    expect(await screen.findByTestId("cordada-missing")).toBeInTheDocument();
  });
  it("'Ver o meu dia de hoje' abre a tela do dia da expedição", async () => {
    renderIt();
    fireEvent.click(await screen.findByTestId("go-day"));
    expect(screen.getByTestId("where")).toHaveTextContent("/expeditions/e1/day");
  });
  it("o mural da cordada aparece na tela, com a caixa de mensagem e as mensagens só com apelido", async () => {
    renderIt();
    expect(await screen.findByTestId("mural-cordada")).toBeInTheDocument();
    expect(await screen.findByTestId("mural-author")).toHaveTextContent("Pico Azul");
    expect(screen.getByTestId("mural-composer")).toBeInTheDocument();
  });
  it("cordada encerrada: mural só para leitura (sem caixa de mensagem)", async () => {
    st.data = detail({ status: "encerrada" });
    renderIt();
    expect(await screen.findByTestId("mural-closed")).toHaveTextContent("só para leitura");
    expect(screen.queryByTestId("mural-composer")).toBeNull();
  });
});
