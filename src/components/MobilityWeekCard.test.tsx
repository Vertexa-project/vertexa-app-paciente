import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({ week: null as unknown }));
vi.mock("@/lib/api", () => ({ getMyMobilityWeek: async () => api.week, listMobilityExercises: async () => [], logMobilitySession: vi.fn() }));
import MobilityWeekCard from "./MobilityWeekCard";

const renderIt = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><MobilityWeekCard /></MemoryRouter></QueryClientProvider>);

describe("MobilityWeekCard (app)", () => {
  it("sem meta: 'Sem meta', mesmo com 0 sessões (nunca 0%)", async () => {
    api.week = { week_start: "a", week_end: "b", done: 0, minutes: 0, goal: null, pct: null, extra: 0 };
    renderIt();
    expect(await screen.findByTestId("mobility-progress")).toHaveTextContent("Sem meta");
    expect(screen.getByTestId("mobility-week-card").textContent).not.toMatch(/%/);
    expect(screen.getByText("Nenhuma sessão esta semana")).toBeInTheDocument();
  });
  it("com meta: realizado de meta e minutos", async () => {
    api.week = { week_start: "a", week_end: "b", done: 2, minutes: 25, goal: 3, pct: 67, extra: 0 };
    renderIt();
    expect(await screen.findByTestId("mobility-progress")).toHaveTextContent("2 de 3 sessões");
    expect(screen.getByText("2 sessões esta semana · 25 min")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Registrar mobilidade" })).toBeInTheDocument();
  });
});
