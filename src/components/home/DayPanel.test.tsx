import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { TrainingWeek } from "@/lib/trainingWeek";
import type { MuscleMap, MusclePeriodData } from "@/lib/muscleVolume";

const api = vi.hoisted(() => ({
  adherence: null as unknown, adherenceThrows: false,
  water: 0, waterThrows: false,
  meals: null as unknown, plan: [] as unknown[], pending: null as unknown,
  week: null as unknown, weekThrows: false, map: null as unknown, mapThrows: false,
  logHydration: vi.fn(async (a: { liters: number }) => { api.water = Math.round((api.water + a.liters) * 100) / 100; }),
}));

vi.mock("@/lib/api", () => ({
  getStreakSummary: vi.fn(async () => { if (api.adherenceThrows) throw new Error("x"); const a = api.adherence as { streak: number; best?: number } | null; return a ? { streak: a.streak, best: a.best ?? a.streak, protected: [], fulfilled: [] } : null; }),
  getHydrationTodayLiters: vi.fn(async () => { if (api.waterThrows) throw new Error("x"); return api.water; }),
  getMealAdherenceToday: vi.fn(async () => api.meals),
  getMyWorkoutPlan: vi.fn(async () => api.plan),
  getPendingSummary: vi.fn(async () => api.pending),
  getMyTrainingWeek: vi.fn(async () => { if (api.weekThrows) throw new Error("x"); return api.week; }),
  getMyMuscleMap: vi.fn(async () => { if (api.mapThrows) throw new Error("x"); return api.map; }),
  logHydration: (a: { liters: number }) => api.logHydration(a),
}));

const { default: DayPanel } = await import("./DayPanel");

const day = (i: number, state: string, today = false) => ({ date: `2026-12-${14 + i}`, dow: i + 1, state, planned: 0, planned_names: [], strength_done: 0, cardio_min: 0, mobility_done: 0, rest: false, is_today: today, is_future: false });
const WEEK = (over: Partial<TrainingWeek> = {}): TrainingWeek => ({
  week_start: "2026-12-14", week_end: "2026-12-20", is_current: true, prev_week: "2026-12-07", next_week: null, has_plan: true,
  strength: { done: 2, goal: 4, goal_source: "plano", pct: 50, extra: 0, partial: 0 },
  cardio: { minutes: 45, sessions: 2, goal: 90, pct: 50, extra_minutes: 0 },
  mobility: { done: 0, minutes: 0, goal: null, pct: null, extra: 0 },
  coverage: { valid: 2, opportunities: 2, pct: 100 },
  days: [day(0, "realizado"), day(1, "realizado"), day(2, "planejado", true), ...[3, 4, 5, 6].map((i) => day(i, "planejado"))] as TrainingWeek["days"],
  ...over,
});
const PERIOD = (over: Partial<MusclePeriodData> = {}): MusclePeriodData => ({
  days: 7, from: "2026-12-14", to: "2026-12-20", has_strength: true, sessions: 2, sessions_without_sets: 0, sets_logged: 16, sets_planned: 0, sets_total: 16,
  unclassified_sets: 0, other_sets: 0, source: "registrada",
  muscles: [{ key: "chest", primary: 14, secondary: 0, weighted: 14, primary_logged: 14, primary_planned: 0, secondary_logged: 0, secondary_planned: 0 },
    { key: "lats", primary: 7, secondary: 0, weighted: 7, primary_logged: 7, primary_planned: 0, secondary_logged: 0, secondary_planned: 0 },
    { key: "biceps", primary: 2, secondary: 0, weighted: 2, primary_logged: 2, primary_planned: 0, secondary_logged: 0, secondary_planned: 0 },
    { key: "abs", primary: 0, secondary: 0, weighted: 0, primary_logged: 0, primary_planned: 0, secondary_logged: 0, secondary_planned: 0 }],
  mobility: { sessions: 0, minutes: 0, has_data: false, regions: [] }, ...over,
});
const MAP = (cur = PERIOD()): MuscleMap => ({ period: "week", today: "2026-12-16", partial: true, secondary_weight: 0.5, notice: "", current: cur, previous: PERIOD({ has_strength: false, muscles: [] }) });
const WORKOUT = { id: "w1", letter: "A", name: "Posterior e glúteo", muscleGroup: "x", dayOfWeek: "x", dayIndex: new Date().getDay(), exercises: [{}, {}, {}], estimatedMinutes: 55, estimatedCalories: 300, completed: false };

function Where() { return <p data-testid="where">{useLocation().pathname}</p>; }
function renderPanel() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter><Routes><Route path="*" element={<><DayPanel /><Where /></>} /></Routes></MemoryRouter></QueryClientProvider>);
}

beforeEach(() => {
  api.adherence = { streak: 5, weeklyCompletionRate: 40 }; api.adherenceThrows = false;
  api.water = 1.25; api.waterThrows = false;
  api.meals = { done: 2, total: 5 }; api.plan = [WORKOUT]; api.pending = { workoutPending: true };
  api.week = WEEK(); api.weekThrows = false; api.map = MAP(); api.mapThrows = false;
  api.logHydration.mockClear();
});

describe("Painel do dia / com dado", () => {
  it("mostra cada cartão com o dado real", async () => {
    renderPanel();
    expect(await screen.findByText("5 dias")).toBeInTheDocument();
    expect(screen.getByTestId("dp-water-main")).toHaveTextContent("1,25 L");
    expect(screen.getByTestId("dp-diet-main")).toHaveTextContent("2/5");
    expect(await screen.findByTestId("dp-workout-main")).toHaveTextContent("Treino A — Posterior e glúteo");
    expect(screen.getByTestId("dp-workout-status")).toHaveTextContent("Pendente");
    expect(await screen.findByTestId("dp-cardio-main")).toHaveTextContent("45/90 min");
    expect(await screen.findByTestId("dp-week-main")).toHaveTextContent("2/4 treinos");
    expect(within(screen.getByTestId("dp-week-days")).getAllByRole("listitem")).toHaveLength(7);
  });

  it("treino concluído hoje aparece como Feito", async () => {
    api.week = WEEK({ days: [day(0, "realizado"), day(1, "realizado"), day(2, "realizado", true), ...[3, 4, 5, 6].map((i) => day(i, "planejado"))] as TrainingWeek["days"] });
    renderPanel();
    expect(await screen.findByText("Feito")).toBeInTheDocument();
  });

  it("treino só começado hoje (sem concluir) continua Pendente", async () => {
    api.pending = { workoutPending: false }; // houve workout_checked 'started' hoje
    api.week = WEEK({ days: [day(0, "realizado"), day(1, "realizado"), day(2, "parcial", true), ...[3, 4, 5, 6].map((i) => day(i, "planejado"))] as TrainingWeek["days"] });
    renderPanel();
    expect(await screen.findByText("Pendente")).toBeInTheDocument();
    expect(screen.queryByText("Feito")).not.toBeInTheDocument();
  });

  it("mapa muscular pinta só os grupos treinados, na faixa da semana", async () => {
    renderPanel();
    await screen.findByTestId("mhm-front");
    const bandOf = (m: string) => Array.from(document.querySelectorAll(`[data-muscle="${m}"]`)).map((e) => e.getAttribute("data-band"));
    expect(new Set(bandOf("chest"))).toEqual(new Set(["3"]));
    expect(new Set(bandOf("lats"))).toEqual(new Set(["2"]));
    expect(new Set(bandOf("biceps"))).toEqual(new Set(["1"]));
    expect(bandOf("abs")).toEqual([]);
    expect(screen.getByRole("img", { name: /Peito: Muito/ })).toBeInTheDocument();
    expect(screen.getByTestId("mhm-legend")).toBeInTheDocument();
  });

  it("água: toque em 250 mL registra 0,25 L e atualiza o total na hora", async () => {
    renderPanel();
    await screen.findByText("5 dias");
    fireEvent.click(screen.getByRole("button", { name: "Registrar 250 mL de água" }));
    await waitFor(() => expect(api.logHydration).toHaveBeenCalledWith({ liters: 0.25 }));
    await waitFor(() => expect(screen.getByTestId("dp-water-main")).toHaveTextContent("1,5 L"));
  });

  it("cada cartão leva à tela do assunto", async () => {
    renderPanel();
    await screen.findByTestId("dp-workout-main");
    const go = async (label: string, path: string) => { fireEvent.click(within(screen.getByTestId(label)).getAllByRole("button")[0]); await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent(path)); };
    await go("dp-workout", "/workout-guide");
    await go("dp-diet", "/plan");
    await go("dp-streak", "/streak");
    await go("dp-water", "/habits");
    await go("dp-cardio", "/log-activity");
  });
});

describe("Painel do dia / vazio explicado", () => {
  beforeEach(() => {
    api.adherence = null; api.water = 0; api.meals = { done: 0, total: 0 }; api.plan = []; api.pending = null;
    api.week = WEEK({ strength: { done: 0, goal: null, goal_source: null, pct: null, extra: 0, partial: 0 }, cardio: { minutes: 0, sessions: 0, goal: null, pct: null, extra_minutes: 0 }, has_plan: false });
    api.map = MAP(PERIOD({ has_strength: false, muscles: [] }));
  });
  it("sem nada registrado, cada cartão diz o motivo e nenhum número inventado", async () => {
    renderPanel();
    expect(await screen.findByText(/Sua sequência começa no primeiro dia cumprido/)).toBeInTheDocument();
    expect(screen.getByTestId("dp-water-main")).toHaveTextContent("0 L");
    expect(screen.getByText(/Nada registrado hoje/)).toBeInTheDocument();
    expect(screen.getByText(/Sem plano alimentar publicado ainda/)).toBeInTheDocument();
    expect(await screen.findByText(/quando a equipe publicar a ficha/)).toBeInTheDocument();
    expect(await screen.findByText(/sem meta de cardio/)).toBeInTheDocument();
    expect(await screen.findByText(/sem meta definida no plano/)).toBeInTheDocument();
    expect(await screen.findByText(/Sem treino registrado no período/)).toBeInTheDocument();
    expect(document.querySelector("[data-band]")).toBeNull();
  });
  it("plano sem treino hoje: 'Sem treino hoje'", async () => {
    api.plan = [{ ...WORKOUT, dayIndex: (new Date().getDay() + 1) % 7 }];
    renderPanel();
    expect(await screen.findByText("Sem treino hoje")).toBeInTheDocument();
  });
  it("sequência zerada (mesma fonte da tela Sequência) convida a cumprir o plano", async () => {
    api.adherence = { streak: 0, best: 6 };
    renderPanel();
    expect(await screen.findByText("0 dias")).toBeInTheDocument();
    expect(screen.getByText(/Cumpra o plano de hoje para começar · recorde 6/)).toBeInTheDocument();
  });
});

describe("Painel do dia / carregando e falha por cartão", () => {
  it("cada cartão tem esqueleto próprio enquanto carrega", () => {
    renderPanel();
    for (const id of ["streak", "water", "diet", "workout", "cardio", "week", "muscles"]) expect(screen.getByTestId(`dp-${id}-skeleton`)).toBeInTheDocument();
  });
  it("falha de um cartão não derruba os outros e oferece tentar de novo", async () => {
    api.waterThrows = true; api.mapThrows = true;
    renderPanel();
    await screen.findByText("5 dias");
    await waitFor(() => expect(within(screen.getByTestId("dp-water")).getByText("Tentar novamente")).toBeInTheDocument());
    await waitFor(() => expect(within(screen.getByTestId("dp-muscles")).getByText("Tentar novamente")).toBeInTheDocument());
    expect(screen.getByTestId("dp-diet-main")).toHaveTextContent("2/5");
    api.waterThrows = false;
    fireEvent.click(within(screen.getByTestId("dp-water")).getByText("Tentar novamente"));
    await waitFor(() => expect(screen.getByTestId("dp-water-main")).toHaveTextContent("1,25 L"));
  });
});
