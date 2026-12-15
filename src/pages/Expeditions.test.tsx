import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const hub = vi.hoisted(() => ({ value: null as unknown, throws: false, collective: null as unknown }));
const mural = vi.hoisted(() => ({ unread: { community: 0, cordadas: [] as Array<{ cordada_id: string; count: number }>, total: 0 } as unknown, page: { items: [] as unknown[], has_more: false, next_before_at: null, next_before_id: null } as unknown }));
vi.mock("@/lib/api", () => ({ getMuralUnread: vi.fn(async () => mural.unread), listMural: vi.fn(async () => mural.page), markMuralRead: vi.fn(async () => ({ read: true })), getExpeditionsHub: vi.fn(async () => { if (hub.throws) throw new Error("x"); return hub.value; }), getCollectiveGoal: vi.fn(async () => hub.collective), getMyAchievements: vi.fn(async () => ({ enabled: true, items: [], progress: {}, medal_animated_today: false, altitude: null })), markAchievementsSeen: vi.fn(async () => []),
  getMyCordadas: vi.fn(async () => ({ limits: { min: 2, max: 4, weekly_protections: 1 }, profile: { nickname: "Pico Azul", avatar_key: "urso", accepts_invites: true, avatars: [] }, cordadas: [], invites: [] })) }));
const nov = vi.hoisted(() => ({ page: { items: [] as unknown[], hasMore: false } }));
vi.mock("@/lib/api/novidades", () => ({ ANNOUNCEMENTS_PAGE_SIZE: 10, listAnnouncements: vi.fn(async () => nov.page) }));
vi.mock("@/lib/conquistas/loader", () => ({ CONQUISTAS_BASE: "/conquistas/", carregarConquistas: () => new Promise(() => {}) }));

const { default: Expeditions } = await import("./Expeditions");

const cat = (o: Record<string, unknown>) => ({ id: "x", slug: "natal", title: "Expedição Natal", kind: "temporada", duration_days: 24, goal_meters: 2400, mode: "ambos", window_start: "2026-12-01", window_end: "2026-12-24",
  season_label: "1 a 24/12", description: null, cover_url: null, from_clinic: false, status: "aberta", joined: false, climbing: 46, ...o });
const HUB = {
  enabled: true, altitude: 1840, level: { index: 2, name: "Acampamento 2", floor: 1000, next_name: "Acampamento 3", next_floor: 2000, remaining: 160 },
  active: [
    { participant_id: "p1", expedition_id: "e1", slug: "natal", title: "Expedição Natal", cover_url: null, mode: "solo", day_index: 7, total_days: 24, days_done: 7, meters: 700, goal_meters: 2400, today_claimed: false },
    { participant_id: "p2", expedition_id: "e2", slug: "habito-21", title: "Hábito 21", cover_url: null, mode: "solo", day_index: 12, total_days: 21, days_done: 12, meters: 1200, goal_meters: 2100, today_claimed: true },
  ],
  catalog: [cat({ id: "e1", joined: true }), cat({ id: "e3", slug: "ano-novo", title: "Expedição Ano Novo", status: "em_breve", window_start: "2027-01-01", season_label: "jan · 21 dias" }),
    cat({ id: "e4", slug: "primeira-trilha", title: "Primeira Trilha", kind: "sempre", duration_days: 7, mode: "solo", window_start: null, season_label: "7 dias · solo" }),
    cat({ id: "e5", slug: "trilha-clinica", title: "Trilha da Clínica", kind: "clinica", from_clinic: true, status: "aberta" })],
};
function renderIt(path = "/expeditions") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={[path]}><Expeditions /></MemoryRouter></QueryClientProvider>);
}
beforeEach(() => { hub.value = HUB; hub.throws = false; hub.collective = null; mural.unread = { community: 0, cordadas: [], total: 0 }; mural.page = { items: [], has_more: false, next_before_at: null, next_before_id: null }; });

describe("Expedições · aba Subindo", () => {
  it("mostra a altitude, o nível e quanto falta para o próximo acampamento", async () => {
    renderIt();
    expect(await screen.findByTestId("altitude-value")).toHaveTextContent("1.840 m");
    expect(screen.getByTestId("altitude-card")).toHaveTextContent("Acampamento 2");
    expect(screen.getByTestId("altitude-next")).toHaveTextContent("160 m para o Acampamento 3");
  });
  it("lista as subidas ativas com dia, metros e a marca de dia cumprido", async () => {
    renderIt();
    const cards = await screen.findAllByTestId("active-card");
    expect(screen.getByTestId("active-heading")).toHaveTextContent("Suas subidas · 2 ativas");
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent("Dia 7 de 24"); expect(cards[0]).toHaveTextContent("700 m de 2.400 m"); expect(cards[0]).toHaveTextContent("Ver o dia");
    expect(within(cards[1]).getByLabelText("Dia cumprido")).toBeInTheDocument();
  });
  it("botão fixo 'Subir hoje · +100 m' quando há dia pendente", async () => {
    renderIt();
    expect(await screen.findByRole("button", { name: /Subir hoje · \+100 m/ })).toBeInTheDocument();
  });
  it("tudo cumprido: avisa para voltar amanhã", async () => {
    hub.value = { ...HUB, active: [HUB.active[1]] };
    renderIt();
    expect(await screen.findByTestId("all-done")).toHaveTextContent("volte amanhã");
  });
  it("sem subida ativa: estado vazio e botão para escolher", async () => {
    hub.value = { ...HUB, active: [], altitude: 0, level: null };
    renderIt();
    expect(await screen.findByTestId("active-empty")).toBeInTheDocument();
    expect(screen.getByTestId("altitude-value")).toHaveTextContent("0 m");
    expect(screen.getByTestId("altitude-next")).toHaveTextContent("300 m para o Acampamento 1");
    fireEvent.click(screen.getByRole("button", { name: "Escolher uma expedição" }));
    expect(await screen.findByTestId("featured-card")).toBeInTheDocument();
  });
});

describe("Expedições · subabas", () => {
  it("as 6 subabas existem (Comunidade e Novidades entre Cordadas e Selos)", async () => {
    renderIt();
    await screen.findByTestId("altitude-card");
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Subindo", "Explorar", "Cordadas", "Comunidade", "Novidades", "Selos"]);
    for (const t of screen.getAllByRole("tab")) expect(t.className).toMatch(/\bh-11\b/);
  });
  it("Novidades: post fixo Aprenda a usar o app no topo e os avisos da clínica; Comunidade e Selos seguem funcionando", async () => {
    nov.page = { items: [{ id: "n1", title: "Horário de Natal", body: "Atendemos até 23/12.", pinned: true, published_at: "2026-12-10T12:00:00Z" }], hasMore: false };
    renderIt();
    await screen.findByTestId("altitude-card");
    fireEvent.click(screen.getByRole("tab", { name: "Novidades" }));
    expect(screen.getByTestId("aprenda-post")).toHaveTextContent("Aprenda a usar o app");
    expect(await screen.findByTestId("novidade-titulo")).toHaveTextContent("Horário de Natal");
    fireEvent.click(screen.getByRole("tab", { name: "Comunidade" }));
    expect(await screen.findByTestId("comunidade-tab")).toBeInTheDocument();
  });
  it("link direto ?aba=novidades abre a aba, e ela aparece mesmo com Expedições desligadas na clínica", async () => {
    hub.value = { ...HUB, enabled: false };
    nov.page = { items: [], hasMore: false };
    renderIt("/expeditions?aba=novidades");
    expect(await screen.findByTestId("aprenda-post")).toBeInTheDocument();
    expect(await screen.findByTestId("novidades-vazio")).toBeInTheDocument();
    expect(screen.queryByTestId("exp-off")).toBeNull();
  });
  it("contador de novas mensagens: na aba Comunidade e, somado, na aba Cordadas (só dentro do app)", async () => {
    mural.unread = { community: 3, cordadas: [{ cordada_id: "c1", count: 2 }, { cordada_id: "c2", count: 1 }], total: 6 };
    renderIt();
    expect(await screen.findByTestId("community-new-badge")).toHaveTextContent("3");
    expect(screen.getByTestId("cordadas-new-badge")).toHaveTextContent("3");
  });
  it("sem mensagem nova não aparece contador", async () => {
    renderIt();
    await screen.findByTestId("altitude-card");
    expect(screen.queryByTestId("community-new-badge")).toBeNull();
    expect(screen.queryByTestId("cordadas-new-badge")).toBeNull();
  });
  it("Comunidade abre o mural da clínica, com a caixa de mensagem e as mensagens só com apelido", async () => {
    mural.page = { items: [{ id: "m1", scope: "comunidade", body: "Subi hoje!", created_at: new Date().toISOString(), is_mine: false, author: { handle: "h1", nickname: "Pico Verde", avatar_key: "urso" }, reactions: [{ kind: "forca", count: 1, mine: false }, { kind: "aplauso", count: 0, mine: false }, { kind: "coracao", count: 0, mine: false }] }], has_more: false, next_before_at: null, next_before_id: null };
    renderIt("/expeditions?aba=comunidade");
    expect(await screen.findByTestId("mural-comunidade")).toBeInTheDocument();
    expect(await screen.findByTestId("mural-author")).toHaveTextContent("Pico Verde");
    expect(screen.getByTestId("mural-input")).toBeInTheDocument();
  });
  it("Explorar: destaque, próximas temporadas e sempre disponíveis", async () => {
    renderIt("/expeditions?aba=explorar");
    expect(await screen.findByTestId("featured-card")).toHaveTextContent("Expedição Natal");
    expect(within(screen.getByTestId("upcoming")).getByText("Ano Novo")).toBeInTheDocument();
    expect(within(screen.getByTestId("always")).getByText("Primeira Trilha")).toBeInTheDocument();
  });
  it("Explorar: filtro 'Da clínica' mostra só a da clínica", async () => {
    renderIt("/expeditions?aba=explorar");
    await screen.findByTestId("featured-card");
    fireEvent.click(screen.getByRole("button", { name: "Da clínica" }));
    expect(screen.getByTestId("featured-card")).toHaveTextContent("Trilha da Clínica");
    expect(screen.queryByTestId("always")).toBeNull();
  });
  it("Explorar: a expedição criada pela clínica aparece com capa, datas e modo (e a etiqueta «Da sua clínica»)", async () => {
    hub.value = { ...HUB, catalog: [cat({ id: "k1", slug: "verao-da-clinica-ab12cd", title: "Verão da Clínica", kind: "clinica", from_clinic: true, status: "em_breve", window_start: "2026-12-10", window_end: "2026-12-30",
      season_label: "10/12 a 30/12 · 21 dias", mode: "cordada", goal_meters: 2100, cover_url: "https://x.supabase.co/storage/v1/object/public/expedition-covers/c1/verao.webp", climbing: 0 })] };
    renderIt("/expeditions?aba=explorar");
    const card = await screen.findByTestId("catalog-card");
    expect(card).toHaveTextContent("Verão da Clínica"); expect(card).toHaveTextContent("10/12 a 30/12 · 21 dias"); expect(within(card).getByTestId("exp-goal")).toHaveTextContent("2.100 m até o cume");
    expect(within(card).getByTestId("from-clinic")).toHaveTextContent("Da sua clínica");
    expect(card.querySelector("img")).toHaveAttribute("src", "https://x.supabase.co/storage/v1/object/public/expedition-covers/c1/verao.webp");
  });
  it("Explorar: a expedição da clínica aberta vira o destaque, com capa, datas, modo e a etiqueta", async () => {
    hub.value = { ...HUB, catalog: [cat({ id: "k2", slug: "trilha-x", title: "Trilha X", kind: "clinica", from_clinic: true, status: "aberta", season_label: "01/12 a 21/12 · 21 dias", mode: "ambos", cover_url: "/expeditions/verao.webp" })] };
    renderIt("/expeditions?aba=explorar");
    const f = await screen.findByTestId("featured-card");
    expect(f).toHaveTextContent("Trilha X"); expect(f).toHaveTextContent("01/12 a 21/12 · 21 dias · solo ou em cordada"); expect(within(f).getByTestId("from-clinic")).toBeInTheDocument();
    expect(f.querySelector("img")).toHaveAttribute("src", "/expeditions/verao.webp");
  });
  it("Explorar: meta coletiva da clínica (Cume Coletivo) com barra e só agregado; some quando não está ligada ou não há Cume Coletivo", async () => {
    const withCume = { ...HUB, catalog: [...HUB.catalog, cat({ id: "cc", slug: "cume-coletivo", title: "Cume Coletivo", kind: "coletiva", mode: "cordada", goal_meters: 8848, window_start: null, season_label: null })] };
    hub.value = withCume; hub.collective = { enabled: true, goal: 8848, meters: 2212, contributors: 4, reached: false, remaining: 6636, my_meters: 300 };
    const { unmount } = renderIt("/expeditions?aba=explorar");
    const card = await screen.findByTestId("collective-card");
    expect(within(card).getByTestId("collective-meters")).toHaveTextContent("2.212 m de 8.848 m neste mês");
    expect(within(card).getByTestId("collective-note")).toHaveTextContent("4 pessoas já subiram · faltam 6.636 m · você: 300 m");
    expect(within(card).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2212");
    unmount();
    hub.collective = { enabled: true, goal: 8848, meters: 9000, contributors: 1, reached: true, remaining: 0, my_meters: 100 };
    const r2 = renderIt("/expeditions?aba=explorar");
    expect(await screen.findByTestId("collective-note")).toHaveTextContent("A clínica chegou ao cume! Quem contribuiu ganhou o selo Cume Coletivo.");
    r2.unmount();
    hub.collective = { enabled: false };
    const r3 = renderIt("/expeditions?aba=explorar");
    await screen.findByTestId("featured-card");
    expect(screen.queryByTestId("collective-card")).toBeNull();
    r3.unmount();
    hub.collective = { enabled: true, goal: 8848, meters: 10, contributors: 1, reached: false, remaining: 8838, my_meters: 0 };
    hub.value = HUB;
    renderIt("/expeditions?aba=explorar");
    await screen.findByTestId("featured-card");
    expect(screen.queryByTestId("collective-card")).toBeNull();
  });
  it("Explorar: filtro sem resultado avisa", async () => {
    hub.value = { ...HUB, catalog: [cat({ id: "z", kind: "sempre", window_start: null, status: "aberta", duration_days: 30 })] };
    renderIt("/expeditions?aba=explorar");
    await screen.findByRole("button", { name: "7 dias" });
    fireEvent.click(screen.getByRole("button", { name: "7 dias" }));
    expect(screen.getByTestId("explore-empty")).toBeInTheDocument();
  });
  it("Cordadas abre o perfil e o estado vazio (sem 'em breve'); Selos abre o Passaporte e as Medalhas", async () => {
    renderIt();
    await screen.findByTestId("altitude-card");
    fireEvent.click(screen.getByRole("tab", { name: "Cordadas" }));
    expect(await screen.findByTestId("cordadas-empty")).toHaveTextContent("Ninguém sobe sozinho");
    expect(screen.queryByTestId("soon-notice")).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Selos" }));
    expect(await screen.findByTestId("selos-tab")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Passaporte · 0\/23/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Medalhas · 0\/20/ })).toBeInTheDocument();
  });
});

describe("Expedições · estados", () => {
  it("clínica sem Expedições ligada: aviso e volta para a Hoje", async () => {
    hub.value = { enabled: false, altitude: 0, level: null, active: [], catalog: [] };
    renderIt();
    expect(await screen.findByTestId("exp-off")).toHaveTextContent("ainda não estão ativas");
  });
  it("erro de rede: mensagem e 'Tentar de novo'", async () => {
    hub.throws = true;
    renderIt();
    expect(await screen.findByText("Não foi possível carregar as expedições.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
  });
});
