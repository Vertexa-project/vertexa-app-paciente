import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({ map: null as unknown, calls: [] as string[], fail: false }));
vi.mock("@/lib/api", () => ({
  getMyTrainingWeek: async () => null,
  getMyMuscleMap: async (p: string) => { api.calls.push(p); if (api.fail) throw new Error("x"); return api.map; },
}));
import MuscleVolumeCard from "./MuscleVolumeCard";
import { CANONICAL_MUSCLES } from "@/lib/muscleMap";
import type { MuscleMap, MusclePeriodData } from "@/lib/muscleVolume";

const renderIt = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MuscleVolumeCard /></QueryClientProvider>);
const row = (key: string, primary = 0, secondary = 0) => ({ key, primary, secondary, weighted: primary + secondary / 2, primary_logged: primary, primary_planned: 0, secondary_logged: secondary, secondary_planned: 0 });
const period = (over: Partial<MusclePeriodData> = {}): MusclePeriodData => ({
  days: 7, from: "2026-11-30", to: "2026-12-06", has_strength: true, sessions: 1, sessions_without_sets: 0, sets_logged: 8, sets_planned: 0, sets_total: 8, unclassified_sets: 0, other_sets: 0, source: "registrada",
  muscles: CANONICAL_MUSCLES.map((k) => row(k, k === "chest" ? 8 : 0, k === "triceps" ? 4 : 0)), mobility: { sessions: 0, minutes: 0, has_data: false, regions: [] }, ...over,
});
const empty = period({ has_strength: false, sessions: 0, sets_logged: 0, sets_total: 0, source: "nenhuma", muscles: CANONICAL_MUSCLES.map((k) => row(k)) });
const base = (over: Partial<MuscleMap> = {}): MuscleMap => ({ period: "week", today: "2026-12-04", partial: true, secondary_weight: 0.5, notice: "Volume de séries registradas, não ativação do músculo, ganho de massa ou lesão.", current: period(), previous: empty, ...over });

describe("MuscleVolumeCard (app, 'Músculos trabalhados')", () => {
  it("sem treino: 'Sem treino registrado no período', nenhuma linha de músculo", async () => {
    api.fail = false; api.map = base({ current: empty });
    renderIt();
    expect(await screen.findByTestId("mm-empty")).toHaveTextContent("Sem treino registrado no período");
    expect(screen.queryByTestId("mm-row-chest")).toBeNull();
    expect(screen.getByTestId("mm-notice")).toHaveTextContent("não ativação do músculo");
  });
  it("13 músculos, faixa, legenda, fonte, aviso; apoio separado", async () => {
    api.fail = false; api.map = base();
    renderIt();
    expect(await screen.findByTestId("mm-row-chest")).toHaveAttribute("data-band", "2");
    expect(screen.getAllByTestId(/^mm-row-/)).toHaveLength(13);
    expect(screen.getByTestId("mm-row-chest")).toHaveTextContent("8 séries · Moderado");
    expect(screen.getByTestId("mm-row-triceps")).toHaveTextContent("Só como apoio");
    expect(screen.getByTestId("mm-legend")).toHaveTextContent("Muito: 12 séries ou mais por semana");
    expect(screen.getByTestId("mm-source")).toHaveTextContent("registradas durante o treino");
    expect(screen.getByTestId("mm-compare")).toHaveTextContent("não tem treino registrado");
  });
  it("comparativo com o anterior e 'não classificado: N séries'", async () => {
    api.fail = false; api.map = base({ previous: period({ muscles: CANONICAL_MUSCLES.map((k) => row(k, k === "chest" ? 5 : 0)) }), current: period({ unclassified_sets: 5 }) });
    renderIt();
    expect(await screen.findByTestId("mm-delta-chest")).toHaveTextContent("3 a mais que o anterior");
    expect(screen.getByTestId("mm-unclassified")).toHaveTextContent("Não classificado: 5 séries");
  });
  it("mobilidade por região separada da força", async () => {
    api.fail = false; api.map = base({ current: period({ has_strength: false, sets_total: 0, source: "nenhuma", muscles: CANONICAL_MUSCLES.map((k) => row(k)), mobility: { sessions: 2, minutes: 30, has_data: true, regions: [{ region: "quadril", sessions: 2, minutes: 25 }] } }) });
    renderIt();
    expect(await screen.findByTestId("mm-no-strength")).toBeInTheDocument();
    expect(screen.getByTestId("mm-mobility")).toHaveTextContent("2 sessões · 30 min no período");
    expect(screen.getByTestId("mm-mobility")).toHaveTextContent("Quadril");
  });
  it("troca de período pede o período certo", async () => {
    api.fail = false; api.map = base(); api.calls = [];
    renderIt();
    await screen.findByTestId("mm-row-chest");
    fireEvent.click(screen.getByRole("button", { name: "Anterior" }));
    await waitFor(() => expect(api.calls).toContain("prev_week"));
    expect(screen.getByRole("button", { name: "Anterior" })).toHaveAttribute("aria-pressed", "true");
  });
  it("sem emoji, sem quebra de palavra forçada, alvos de toque de 44 px nos botões de período", async () => {
    api.fail = false; api.map = base();
    const { container } = renderIt();
    await screen.findByTestId("mm-row-chest");
    expect(container.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(container.innerHTML).not.toMatch(/break-all/);
    for (const b of screen.getAllByRole("button")) expect(b.className).toMatch(/h-11/);
  });
  it("erro: avisa e oferece tentar novamente", async () => {
    api.fail = true;
    renderIt();
    expect(await screen.findByText("Não foi possível carregar agora.", {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeInTheDocument();
  });
});
