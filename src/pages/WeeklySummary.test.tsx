import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { WeeklySummary as S } from "@/lib/weeklySummary";
import type { WeekPoints } from "@/lib/weekPoints";

const api = vi.hoisted(() => ({ points: null as unknown }));
const card = vi.hoisted(() => ({ draw: vi.fn(async () => new Blob(["x"])), share: vi.fn(async () => "shared" as string) }));
const hook = vi.hoisted(() => ({ state: { summary: null as unknown, isLoading: false, isError: false, refetch: vi.fn() } }));
vi.mock("@/hooks/useWeeklySummary", () => ({ useWeeklySummary: () => hook.state }));
vi.mock("@/lib/api", () => ({ getMyClinicBrand: vi.fn(async () => null), getMyWeekPoints: vi.fn(async () => api.points) }));
vi.mock("@/lib/weeklyCard", () => ({ drawWeeklyCard: card.draw, shareOrDownload: card.share }));

const { default: WeeklySummary } = await import("./WeeklySummary");

const SUMMARY: S = {
  rangeStart: "2026-10-19", rangeEnd: "2026-10-25", isClosed: false,
  kcalByDay: [480, 420, 510, 0, 0, 0, 0], kcalTotal: 1410, kcalAvgPerDay: 470, kcalVsPrevPct: 8,
};

const POINTS: WeekPoints = {
  from: "2026-10-16", to: "2026-10-22", week_start: "2026-10-19", vri: 84, streak: 9,
  goals: [{ area: "treino", label: "Treino", done: 4, expected: 4, unit: "treinos", status: "cumprida" }, { area: "remedios", label: "Remédios", done: 0, expected: 7, unit: "doses", status: "sem_registro" }],
  goals_met: 1, goals_total: 2,
  strong: { area: "treino", text: "Treinos consistentes: 14 de 16 treinos nas últimas 4 semanas." }, strong_empty: null,
  improve: { area: "remedios", text: "Remédios: ainda não há registro nos últimos 7 dias." }, improve_empty: null,
  note: null,
};
const NOTE = { body: "Subimos a carga.", author: "Dra. Teste", date: "2026-10-20" };

const renderIt = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><WeeklySummary /></MemoryRouter></QueryClientProvider>);
beforeEach(() => { api.points = POINTS; card.draw.mockClear(); card.share.mockClear(); hook.state = { summary: SUMMARY, isLoading: false, isError: false, refetch: vi.fn() }; });

describe("Resumo da semana (PDF do Ernâni, tela 17)", () => {
  it("mostra total, variação, média e o período", () => {
    renderIt();
    const kcal = screen.getByTestId("weekly-kcal");
    expect(kcal).toHaveTextContent("1.410");
    expect(kcal).toHaveTextContent("+8% vs. semana anterior");
    expect(screen.getByText(/19 a 25 out · em andamento/)).toBeInTheDocument();
    expect(screen.getByText("470")).toBeInTheDocument();
  });
  it("card de pontos: VRI, sequência, metas cumpridas, um ponto forte e um a melhorar", async () => {
    renderIt();
    const c = await screen.findByTestId("points-card");
    for (const t of ["84VRI de 100", "9 dias", "1 de 2", "4 de 4 treinos · cumprida", "sem registro", "Treinos consistentes: 14 de 16", "ainda não há registro nos últimos 7 dias"]) expect(c).toHaveTextContent(t);
  });
  it("sem dado: falta registro, nunca 0% nem elogio", async () => {
    api.points = { ...POINTS, vri: null, streak: null, goals: [], goals_met: 0, goals_total: 0, strong: null, strong_empty: "Ainda não há registro suficiente para apontar um ponto forte.", improve: null, improve_empty: "Ainda não há registro suficiente." };
    renderIt();
    const c = await screen.findByTestId("points-card");
    expect(screen.getAllByText("sem registro suficiente")).toHaveLength(3);
    expect(c).not.toHaveTextContent(/(^|[^0-9])0%|consistente|excelente/);
  });
  it("sem base de comparação: sem selo de variação", () => {
    hook.state.summary = { ...SUMMARY, kcalVsPrevPct: null };
    renderIt();
    expect(screen.queryByText(/vs. semana anterior/)).not.toBeInTheDocument();
  });
  it("queda mostra seta para baixo, sem '+'", () => {
    hook.state.summary = { ...SUMMARY, kcalVsPrevPct: -12 };
    renderIt();
    expect(screen.getByText("↓ -12% vs. semana anterior")).toBeInTheDocument();
  });
  it("carregando e erro têm estados próprios", () => {
    hook.state = { summary: null, isLoading: true, isError: false, refetch: vi.fn() };
    const { unmount } = renderIt();
    expect(screen.queryByTestId("weekly-kcal")).not.toBeInTheDocument();
    unmount();
    hook.state = { summary: null, isLoading: false, isError: true, refetch: vi.fn() };
    renderIt();
    expect(screen.getByText("Não foi possível carregar o resumo da semana.")).toBeInTheDocument();
  });
  it("avisa que é estimativa, não gasto medido", () => {
    renderIt();
    expect(screen.getByText(/Não é gasto medido/)).toBeInTheDocument();
  });

  it("sem recado publicado: nada de recado, nem automático", async () => {
    renderIt();
    await screen.findByTestId("points-card");
    expect(screen.queryByTestId("team-note")).not.toBeInTheDocument();
    expect(screen.queryByText(/Recado/i)).not.toBeInTheDocument();
  });
  it("recado do profissional aparece com nome e data", async () => {
    api.points = { ...POINTS, note: NOTE };
    renderIt();
    const n = await screen.findByTestId("team-note");
    expect(n).toHaveTextContent("Subimos a carga.");
    expect(n).toHaveTextContent("Dra. Teste · 20/10/2026");
  });
  it("compartilhar gera a imagem com os mesmos pontos e entrega ao sistema", async () => {
    renderIt();
    await screen.findByTestId("points-card");
    fireEvent.click(screen.getByText("Compartilhar resumo"));
    await waitFor(() => expect(card.share).toHaveBeenCalled());
    expect((card.draw.mock.calls[0] as unknown[])[1]).toEqual(POINTS);
    expect(await screen.findByRole("status")).toHaveTextContent("Resumo compartilhado.");
  });
  it("sem suporte a canvas: avisa em vez de dizer que compartilhou", async () => {
    card.draw.mockResolvedValueOnce(null as unknown as Blob);
    renderIt();
    await screen.findByTestId("points-card");
    fireEvent.click(screen.getByText("Compartilhar resumo"));
    expect(await screen.findByRole("status")).toHaveTextContent("Não foi possível gerar a imagem");
    expect(card.share).not.toHaveBeenCalled();
  });
});
