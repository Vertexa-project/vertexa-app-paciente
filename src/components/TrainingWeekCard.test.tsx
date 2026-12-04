import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({ week: null as unknown, calls: [] as (string | null)[] }));
vi.mock("@/lib/api", () => ({ getMyTrainingWeek: async (w: string | null) => { api.calls.push(w); return api.week; } }));
import TrainingWeekCard from "./TrainingWeekCard";
import type { TrainingDay, TrainingWeek } from "@/lib/trainingWeek";

const renderIt = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><TrainingWeekCard /></QueryClientProvider>);
const days = (states: TrainingDay["state"][]): TrainingDay[] => states.map((s, i) => ({ date: `2026-12-0${i + 1}`, dow: i + 1, state: s, planned: 1, planned_names: [], strength_done: s === "realizado" ? 1 : 0, cardio_min: 0, mobility_done: 0, rest: s === "descanso", is_today: false, is_future: s === "planejado" }));
const base: TrainingWeek = {
  week_start: "2026-11-30", week_end: "2026-12-06", is_current: true, prev_week: "2026-11-23", next_week: null, has_plan: true,
  strength: { done: 0, goal: null, goal_source: null, pct: null, extra: 0, partial: 0 },
  cardio: { minutes: 0, sessions: 0, goal: null, pct: null, extra_minutes: 0 },
  mobility: { done: 0, minutes: 0, goal: null, pct: null, extra: 0 },
  coverage: { valid: 0, opportunities: 0, pct: null },
  days: days(["nada_previsto", "nada_previsto", "nada_previsto", "nada_previsto", "nada_previsto", "nada_previsto", "nada_previsto"]),
};

describe("TrainingWeekCard (app, 'Minha semana')", () => {
  it("sem meta: 'Sem meta' nos três blocos, sem barra nem porcentagem (nunca 0%)", async () => {
    api.week = base;
    renderIt();
    expect(await screen.findByTestId("tw-strength-main")).toHaveTextContent("Sem meta");
    expect(screen.getByTestId("tw-cardio-main")).toHaveTextContent("Sem meta");
    expect(screen.getByTestId("tw-mobility-main")).toHaveTextContent("Sem meta");
    expect(screen.getByTestId("training-week-card").textContent).not.toMatch(/\d\s*%/);
    expect(screen.queryByRole("progressbar")).toBeNull();
  });
  it("5 de 4: 100% e 1 extra à parte; cardio em minutos; mobilidade em sessões", async () => {
    api.week = { ...base, strength: { done: 5, goal: 4, goal_source: "definida", pct: 100, extra: 1, partial: 0 }, cardio: { minutes: 65, sessions: 2, goal: 90, pct: 72, extra_minutes: 0 }, mobility: { done: 1, minutes: 10, goal: 3, pct: 33, extra: 0 } };
    renderIt();
    expect(await screen.findByTestId("tw-strength-main")).toHaveTextContent("5 de 4 sessões");
    expect(screen.getByTestId("tw-strength")).toHaveTextContent("1 a mais que a meta");
    expect(screen.getAllByRole("progressbar")[0]).toHaveAttribute("aria-valuenow", "100");
    expect(screen.getByTestId("tw-cardio-main")).toHaveTextContent("65 de 90 min");
    expect(screen.getByTestId("tw-mobility-main")).toHaveTextContent("1 de 3 sessões");
  });
  it("explica a meta que veio do plano", async () => {
    api.week = { ...base, strength: { done: 1, goal: 3, goal_source: "plano", pct: 33, extra: 0, partial: 0 } };
    renderIt();
    expect(await screen.findByText(/Sua meta de força vem do seu plano de treino: 3 dias na semana/)).toBeInTheDocument();
  });
  it("calendário com os cinco estados em texto e ícone, e dia futuro como 'Previsto'", async () => {
    api.week = { ...base, days: days(["realizado", "parcial", "planejado", "sem_registro", "descanso", "planejado", "planejado"]) };
    renderIt();
    await screen.findByTestId("tw-calendar");
    expect(screen.getAllByRole("listitem").map((i) => i.getAttribute("data-state"))).toEqual(["realizado", "parcial", "planejado", "sem_registro", "descanso", "planejado", "planejado"]);
    for (const t of ["Feito", "Parcial", "Previsto", "Sem registro", "Descanso"]) expect(screen.getAllByText(t).length).toBeGreaterThan(0);
    expect(screen.getByTestId("tw-calendar").querySelectorAll("svg[data-ms-icon]")).toHaveLength(7);
  });
  it("cobertura em palavras simples e aviso de que não registrar não é não treinar", async () => {
    api.week = { ...base, coverage: { valid: 2, opportunities: 3, pct: 67 } };
    renderIt();
    expect(await screen.findByTestId("tw-coverage")).toHaveTextContent("Você registrou 2 de 3 dias com treino previsto.");
    expect(screen.getByText(/Não registrar não significa que você não treinou/)).toBeInTheDocument();
  });
  it("semana anterior: pede a segunda anterior; na atual não existe 'próxima'", async () => {
    api.week = base; api.calls.length = 0;
    renderIt();
    expect(await screen.findByRole("button", { name: "Próxima semana" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Semana anterior" }));
    await waitFor(() => expect(api.calls.at(-1)).toBe("2026-11-23"));
  });
});
