import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

/** D268/D269 (Quadro #3428): o gráfico usa a mesma série do peso atual (com a avaliação) e vírgula. */
const rows = vi.hoisted(() => ({
  logs: [
    { id: "w2", patient_id: "p", weight_kg: 70.3, measured_at: "2026-10-16T12:00:00Z", source: "app", created_at: "", review_status: "ok" },
    { id: "w1", patient_id: "p", weight_kg: 72.5, measured_at: "2026-09-01T12:00:00Z", source: "app", created_at: "", review_status: "ok" },
  ],
  assessments: [{ id: "a1", weight: "68.0", assessed_at: "2026-12-08" }],
}));
vi.mock("@/lib/api/patient", () => ({ getMyPatientId: vi.fn(async () => "p") }));
vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: (table: string) => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "in", "gte", "lte", "not", "order"]) q[m] = () => q;
      q.limit = () => Promise.resolve({ data: table === "body_assessments" ? rows.assessments : rows.logs, error: null });
      return q;
    },
  },
}));
vi.mock("@/lib/api", async () => ({
  ...(await vi.importActual<typeof import("@/lib/api/weight")>("@/lib/api/weight")),
  getActivitySessionsSince: vi.fn(async () => []),
  getActivityEventsSince: vi.fn(async () => []),
  getLatestAdherenceState: vi.fn(async () => null),
  getMyProgressPhotos: vi.fn(async () => []),
}));
vi.mock("@/hooks/useCurrentWeight", () => ({ useCurrentWeight: () => ({ data: { kg: 68, startKg: 72.5 } }) }));
vi.mock("@/hooks/useAchievements", () => ({ useAchievements: () => ({ recent: [], isLoading: false }) }));
vi.mock("@/lib/eventTracker", () => ({ tracker: { track: vi.fn() } }));
vi.mock("@/components/AdherenceByArea", () => ({ default: () => null }));
vi.mock("@/components/WeeklyKcalCard", () => ({ default: () => null }));
vi.mock("@/components/BottomNav", () => ({ default: () => null }));
vi.mock("@/hooks/useTrainingWeek", () => ({ useMyMuscleMap: () => ({ data: undefined, isLoading: true, isError: false, refetch: vi.fn() }) }));

const { default: Progress } = await import("./Progress");
const { getWeightSeries } = await import("@/lib/api/weight");

describe("Evolução do peso", () => {
  it("a série inclui a avaliação, que é o último ponto, com a data do dia certo", async () => {
    const series = await getWeightSeries(60);
    expect(series.map((w) => w.weight_kg)).toEqual([68, 70.3, 72.5]);
    expect(new Date(series[0].measured_at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })).toBe("08/12/2026");
  });

  it("gráfico e variação com vírgula; a barra da avaliação aparece", async () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter><Progress /></MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByText("68")).toBeTruthy();
    expect(screen.getByText("08/12")).toBeTruthy();
    expect(screen.getByText("70,3")).toBeTruthy();
    expect(screen.getByText("72,5kg → 68kg")).toBeTruthy();
    expect(screen.getByText("-4,5kg")).toBeTruthy();
    // D271: a barra tinha 0 px porque a coluna não tinha altura para o percentual.
    const bar = screen.getAllByTestId("barra-peso")[0];
    expect(bar.parentElement!.className).toMatch(/flex-1/);
    expect(bar.parentElement!.parentElement!.className).toMatch(/h-full/);
  });
});
