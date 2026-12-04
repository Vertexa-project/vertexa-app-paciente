import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({ log: vi.fn(), exercises: [] as unknown[], week: null as unknown }));
vi.mock("@/lib/api", () => ({
  logMobilitySession: (i: unknown) => api.log(i),
  listMobilityExercises: async () => api.exercises,
  getMyMobilityWeek: async () => api.week,
}));

import LogMobility from "./LogMobility";

const EX = [
  { id: "mobilidade_quadril-90-90", name: "Quadril 90/90", regions: ["quadril"], mediaUrl: "" },
  { id: "mobilidade_tornozelo-parede", name: "Mobilidade de tornozelo na parede", regions: ["tornozelo"], mediaUrl: "" },
  { id: "mobilidade_circulos-ombro", name: "Círculos de ombro", regions: ["ombros"], mediaUrl: "" },
];
function renderIt(path = "/mobility") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={[path]}><LogMobility /></MemoryRouter></QueryClientProvider>);
}
const save = () => screen.getByRole("button", { name: /Salvar sessão/ });
beforeEach(() => {
  api.log.mockReset();
  api.exercises = EX;
  api.log.mockResolvedValue({ id: "s1", duplicate: false, week: { week_start: "2026-11-30", week_end: "2026-12-06", done: 1, minutes: 10, goal: null, pct: null, extra: 0 } });
});

describe("LogMobility", () => {
  it("só habilita salvar com região e dificuldade; a duração começa em 10 min", () => {
    renderIt();
    expect(save()).toBeDisabled();
    expect(screen.getByTestId("mobility-hint")).toHaveTextContent("região");
    fireEvent.click(screen.getByRole("button", { name: "Quadril" }));
    expect(save()).toBeDisabled();
    expect(screen.getByTestId("mobility-hint")).toHaveTextContent("dificuldade");
    fireEvent.click(screen.getByRole("radio", { name: "Dificuldade 0" }));
    expect(save()).toBeEnabled();
  });
  it("registra região, duração de 5/10/15, exercício opcional e dificuldade; mostra 'Sem meta' quando não há meta", async () => {
    renderIt();
    fireEvent.click(screen.getByRole("button", { name: "Quadril" }));
    fireEvent.click(screen.getByRole("button", { name: "15 min" }));
    fireEvent.click(await screen.findByRole("button", { name: /Quadril 90\/90/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Dificuldade 4" }));
    fireEvent.click(save());
    await waitFor(() => expect(api.log).toHaveBeenCalledTimes(1));
    expect(api.log).toHaveBeenCalledWith(expect.objectContaining({ regions: ["quadril"], durationMin: 15, difficulty: 4, exerciseIds: ["mobilidade_quadril-90-90"], context: "independente" }));
    const result = await screen.findByTestId("mobility-result");
    expect(within(result).getByText("Sem meta")).toBeInTheDocument();
    expect(result.textContent).not.toMatch(/%/);
  });
  it("com meta mostra realizado de meta", async () => {
    api.log.mockResolvedValue({ id: "s1", duplicate: false, week: { week_start: "x", week_end: "y", done: 1, minutes: 10, goal: 3, pct: 33, extra: 0 } });
    renderIt();
    fireEvent.click(screen.getByRole("button", { name: "Ombros" }));
    fireEvent.click(screen.getByRole("radio", { name: "Dificuldade 7" }));
    fireEvent.click(save());
    expect(await screen.findByText("1 de 3 sessões")).toBeInTheDocument();
  });
  it("duração 'Outra' pede os minutos e vale de 1 a 180", async () => {
    renderIt();
    fireEvent.click(screen.getByRole("button", { name: "Estabilidade de core" }));
    fireEvent.click(screen.getByRole("radio", { name: "Dificuldade 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Outra" }));
    expect(save()).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Minutos"), { target: { value: "999" } });
    expect((screen.getByLabelText("Minutos") as HTMLInputElement).value).toBe("180");
    fireEvent.change(screen.getByLabelText("Minutos"), { target: { value: "25" } });
    fireEvent.click(save());
    await waitFor(() => expect(api.log).toHaveBeenCalledWith(expect.objectContaining({ durationMin: 25 })));
  });
  it("o contexto do treino vem da URL e dá para trocar", async () => {
    renderIt("/mobility?context=final");
    expect(screen.getByRole("radio", { name: /Final do treino/ })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByRole("radio", { name: /Aquecimento do treino/ }));
    fireEvent.click(screen.getByRole("button", { name: "Tornozelo" }));
    fireEvent.click(screen.getByRole("radio", { name: "Dificuldade 3" }));
    fireEvent.click(save());
    await waitFor(() => expect(api.log).toHaveBeenCalledWith(expect.objectContaining({ context: "aquecimento" })));
  });
  it("a região filtra os exercícios; exercício sem mídia aparece com o ícone neutro", async () => {
    renderIt();
    expect(await screen.findAllByRole("listitem")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Tornozelo" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("img", { name: "Mobilidade de tornozelo na parede" })).toBeInTheDocument();
  });
  it("erro do servidor aparece e não sai da tela; o mesmo toque usa a mesma chave (sem duplicar)", async () => {
    api.log.mockRejectedValueOnce({ hint: "CLINIC_INACTIVE" });
    renderIt();
    fireEvent.click(screen.getByRole("button", { name: "Quadril" }));
    fireEvent.click(screen.getByRole("radio", { name: "Dificuldade 5" }));
    fireEvent.click(save());
    expect(await screen.findByRole("alert")).toHaveTextContent("pausado");
    fireEvent.click(save());
    await waitFor(() => expect(api.log).toHaveBeenCalledTimes(2));
    expect(api.log.mock.calls[0][0].clientKey).toBe(api.log.mock.calls[1][0].clientKey);
  });
});
