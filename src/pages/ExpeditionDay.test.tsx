import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const st = vi.hoisted(() => ({ today: null as unknown, claim: vi.fn(), claimRes: null as unknown, claimThrows: false, medalToday: false, order: [] as string[], animGate: null as null | Promise<void> }));
vi.mock("@/lib/api", () => ({
  getExpeditionToday: vi.fn(async () => st.today),
  claimExpeditionDay: () => { st.claim(); st.order.push("claim"); if (st.claimThrows) return Promise.reject(new Error("x")); return Promise.resolve(st.claimRes); },
  getMyAchievements: vi.fn(async () => ({ enabled: true, items: [], progress: {}, medal_animated_today: st.medalToday, altitude: null })),
  markAchievementsSeen: vi.fn(async (k: string[]) => k),
}));
vi.mock("@/lib/conquistas/loader", () => ({ CONQUISTAS_BASE: "/conquistas/", carregarConquistas: () => Promise.resolve({
  dia: async () => { st.order.push("anim:dia"); await st.animGate; return { acao: "continuar" }; }, cume: async () => { st.order.push("anim:cume"); return { acao: "continuar" }; },
  selo: async (id: string) => { st.order.push(`anim:selo:${id}`); return { acao: "continuar" }; }, medalha: async (id: string) => { st.order.push(`anim:medalha:${id}`); return { acao: "continuar" }; },
}) }));
const { default: ExpeditionDay } = await import("./ExpeditionDay");

const lvl = (name: string) => ({ index: 2, name, floor: 1000, next_name: "Acampamento 3", next_floor: 2000, remaining: 160 });
const tasks = (done: number[]) => [
  { kind: "workout", id: "w", title: "Treino B · Costas e bíceps", detail: "do seu plano · cerca de 44 min", done: done.includes(0) },
  { kind: "meal", id: "m1", title: "Café da manhã", detail: "08:00", done: done.includes(1) },
  { kind: "meal", id: "m2", title: "Almoço", detail: "12:00", done: done.includes(2) },
  { kind: "supplement", id: "s", title: "Whey", detail: "30 g", done: done.includes(3) },
];
const today = (o: Record<string, unknown> = {}) => ({ expedition_id: "e1", title: "Expedição Natal", slug: "natal", cover_url: null, participant_id: "p", date: "2026-12-03", day_index: 7, total_days: 24, goal_meters: 2400,
  meters: 700, day_meters: 100, tasks: tasks([0, 2]), planned: 4, done_count: 2, fallback_rule: false, fulfilled: false, claimed: false, altitude: 1840, level: lvl("Acampamento 2"), ...o });
const CLAIM = { fulfilled: true, claimed: true, new: true, gained: 100, altitude_from: 1840, altitude_to: 1940, expedition_meters_from: 700, expedition_meters_to: 800, goal_meters: 2400,
  level_from: lvl("Acampamento 2"), level_to: lvl("Acampamento 2"), level_up: false, expedition_completed: false };
function renderIt() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={["/expeditions/e1/day"]}><Routes>
    <Route path="/expeditions/:id/day" element={<ExpeditionDay />} /><Route path="/expeditions" element={<div>LISTA</div>} /></Routes></MemoryRouter></QueryClientProvider>);
}
beforeEach(() => { st.today = today(); st.claim.mockClear(); st.claimRes = CLAIM; st.claimThrows = false; st.medalToday = false; st.order = []; st.animGate = null; });

describe("Tela do dia da expedição", () => {
  it("mostra título, dia, montanha, metros e a altitude", async () => {
    renderIt();
    expect(await screen.findByRole("heading", { name: "Expedição Natal" })).toBeInTheDocument();
    expect(screen.getByText("Dia 7 de 24")).toBeInTheDocument();
    expect(screen.getByTestId("mountain")).toBeInTheDocument();
    expect(screen.getByTestId("day-meters")).toHaveTextContent("700 m");
    expect(screen.getByTestId("day-sub")).toHaveTextContent("de 2.400 m"); expect(screen.getByTestId("day-sub")).toHaveTextContent("faltam 1.700 m"); expect(screen.getByTestId("day-sub")).toHaveTextContent("1.840 m (Acampamento 2)");
  });
  it("lista as tarefas do plano com feitas riscadas", async () => {
    renderIt();
    const rows = await screen.findAllByTestId("day-task");
    expect(rows).toHaveLength(4);
    expect(rows.map((r) => r.getAttribute("data-done"))).toEqual(["true", "false", "true", "false"]);
    expect(rows[0]).toHaveTextContent("Treino B · Costas e bíceps");
  });
  it("com metade do previsto ainda não feita, o botão fica desligado e diz o que falta", async () => {
    st.today = today({ tasks: tasks([0]), done_count: 1 });
    renderIt();
    const b = await screen.findByTestId("day-cta");
    expect(b).toBeDisabled(); expect(b).toHaveTextContent("Falta 1 tarefa para cumprir o dia");
  });
  it("dia cumprido pelo servidor: confirma, chama o servidor uma vez e mostra +100 m", async () => {
    st.today = today({ fulfilled: true });
    renderIt();
    const b = await screen.findByTestId("day-cta");
    expect(b).toBeEnabled(); expect(b).toHaveTextContent("Confirmar o dia · +100 m");
    fireEvent.click(b);
    expect(await screen.findByTestId("celebration")).toBeInTheDocument();
    expect(st.claim).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("celebration-gain")).toHaveTextContent("+100 m");
    expect(screen.getByTestId("celebration-text")).toHaveTextContent("800 m na Expedição Natal.");
    expect(screen.getByTestId("celebration")).toHaveTextContent("Acampamento 3 está a 60 m.");
  });
  it("já confirmado hoje: botão desligado 'volte amanhã' (o front não pede de novo)", async () => {
    st.today = today({ fulfilled: true, claimed: true });
    renderIt();
    const b = await screen.findByTestId("day-cta");
    expect(b).toBeDisabled(); expect(b).toHaveTextContent("volte amanhã");
  });
  it("teto: segunda expedição no mesmo dia mostra +0 m e o aviso dos 100 m", async () => {
    st.today = today({ fulfilled: true });
    st.claimRes = { ...CLAIM, gained: 0, altitude_to: 1840 };
    renderIt();
    fireEvent.click(await screen.findByTestId("day-cta"));
    expect(await screen.findByTestId("celebration-gain")).toHaveTextContent("+0 m");
    expect(screen.getByTestId("celebration-cap")).toHaveTextContent("100 m do dia");
  });
  it("subiu de nível: mostra o novo nível", async () => {
    st.today = today({ fulfilled: true });
    st.claimRes = { ...CLAIM, level_up: true, level_to: lvl("Acampamento 3") };
    renderIt();
    fireEvent.click(await screen.findByTestId("day-cta"));
    expect(await screen.findByTestId("celebration-levelup")).toHaveTextContent("Novo nível: Acampamento 3");
  });
  it("servidor recusa o dia (claimed=false): mostra aviso e não celebra", async () => {
    st.today = today({ fulfilled: true });
    st.claimRes = { ...CLAIM, claimed: false, fulfilled: false, gained: 0 };
    renderIt();
    fireEvent.click(await screen.findByTestId("day-cta"));
    expect(await screen.findByRole("alert")).toHaveTextContent("ainda não conta");
    expect(screen.queryByTestId("celebration")).toBeNull();
  });
  it("erro ao confirmar: mensagem e sem celebração", async () => {
    st.today = today({ fulfilled: true }); st.claimThrows = true;
    renderIt();
    fireEvent.click(await screen.findByTestId("day-cta"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível confirmar");
    expect(screen.queryByTestId("celebration")).toBeNull();
  });
  it("sem plano: explica a regra de reserva (qualquer registro)", async () => {
    st.today = today({ tasks: [], planned: 0, done_count: 0, fallback_rule: true });
    renderIt();
    expect(await screen.findByTestId("day-tasks")).toHaveTextContent("Seu plano não tem tarefas previstas");
    expect(screen.getByTestId("day-cta")).toHaveTextContent("Registre uma atividade do seu plano hoje");
  });
  it("E2: as animações só rodam depois da resposta do servidor, na ordem dia → cume → selo → medalha, e só então aparece o resumo com o bônus", async () => {
    st.today = today({ fulfilled: true });
    st.claimRes = { ...CLAIM, expedition_completed: true, bonus_gained: 100, altitude_to: 2040, achievements: [{ kind: "selo", key: "exp-natal", nivel: 0, bonus_meters: 0, conquistado_em: "2026-12-03T12:00:00Z" }],
      events: [{ tipo: "medalha", id: "sequencia-7", nivel: 1, bonus_meters: 100 }, { tipo: "selo", id: "exp-natal", data: "2026-12-03" }, { tipo: "cume", titulo: "Expedição Natal", slug: "natal", metros: 2400, capa: null }, { tipo: "dia", dia: 7, de: 600, para: 700 }] };
    let solta!: () => void; st.animGate = new Promise<void>((r) => { solta = r; });
    renderIt();
    fireEvent.click(await screen.findByTestId("day-cta"));
    st.today = today({ fulfilled: true, claimed: true, completed: true, meters: 800 });
    await waitFor(() => expect(st.order).toContain("anim:dia"));
    expect(st.order[0]).toBe("claim");                                  // servidor primeiro
    expect(screen.queryByTestId("celebration")).toBeNull();             // resumo só depois da animação
    // atrás das animações a tela já mostra o resultado do servidor, não "Confirmando…" (D132)
    await waitFor(() => expect(screen.getByTestId("day-cta")).toHaveTextContent("Cume conquistado"));
    expect(screen.getByTestId("day-cta")).toBeDisabled();
    solta();
    expect(await screen.findByTestId("celebration")).toBeInTheDocument();
    expect(st.order).toEqual(["claim", "anim:dia", "anim:cume", "anim:selo:exp-natal", "anim:medalha:sequencia-7"]);
    expect(screen.getByTestId("celebration-bonus")).toHaveTextContent("+100 m de bônus");
    expect(screen.getByTestId("celebration-seals")).toBeInTheDocument();
  });
  it("E2: medalha já animada hoje (outra sessão) não anima de novo; claim repetido sem eventos não anima nada", async () => {
    st.today = today({ fulfilled: true }); st.medalToday = true;
    st.claimRes = { ...CLAIM, events: [{ tipo: "medalha", id: "sequencia-7", nivel: 1, bonus_meters: 100 }] };
    renderIt();
    fireEvent.click(await screen.findByTestId("day-cta"));
    expect(await screen.findByTestId("celebration")).toBeInTheDocument();
    expect(st.order).toEqual(["claim"]);
  });
  it("E2: servidor que não confirmou o dia (claimed=false) não anima nada", async () => {
    st.today = today({ fulfilled: true });
    st.claimRes = { ...CLAIM, claimed: false, events: [{ tipo: "dia", dia: 7, de: 600, para: 700 }] };
    renderIt();
    fireEvent.click(await screen.findByTestId("day-cta"));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(st.order).toEqual(["claim"]);
  });
});
