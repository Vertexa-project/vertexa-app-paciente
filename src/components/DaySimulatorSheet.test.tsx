import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const state = vi.hoisted(() => ({ sim: null as unknown, calls: [] as unknown[], enabled: [] as boolean[] }));
vi.mock("@/hooks/useNutritionSim", () => ({
  useMyNutritionSimulation: (sel: unknown, enabled: boolean) => { state.calls.push(sel); state.enabled.push(enabled); return { data: state.sim, isLoading: false, isError: false, refetch: vi.fn() }; },
}));

import DaySimulatorSheet from "./DaySimulatorSheet";
import type { SimItem, SimMeal, Simulation } from "@/lib/nutritionSim";

const item = (over: Partial<SimItem>): SimItem => ({ id: "i", name: "Pão", quantity: 2, unit: "unidade", optional: false, counted: true, included: true, reason: null, kcal: 300, ...over });
const meals = (): SimMeal[] => [
  { meal_id: "cafe", name: "Café da manhã", time: "07:00", can_skip: false, selected: 1, range_kcal: { min: 120, max: 412.5 }, options: [
    { index: 1, text_items: [], declared_kcal: 450, counted_items: 1, missing_items: 1, kcal: 300, items: [item({ id: "i1" }), item({ id: "i2", name: "Café", quantity: null, counted: false, included: false, reason: "sem_quantidade", kcal: null }), item({ id: "i3", name: "Mel", optional: true, included: false, kcal: 30 })] },
    { index: 2, text_items: ["Iogurte com aveia"], declared_kcal: 300, counted_items: 0, missing_items: 0, kcal: null, items: [] },
  ] },
  { meal_id: "fruta", name: "Fruta", time: null, can_skip: true, selected: 1, range_kcal: null, options: [{ index: 1, text_items: ["1 banana"], declared_kcal: 90, counted_items: 1, missing_items: 0, kcal: 90, items: [item({ id: "b", name: "Banana", kcal: 90 })] }] },
];
const sim = (): Simulation => ({
  has_plan: true, notice: "Valores estimados: somam só a opção escolhida em cada refeição.", target: { kcal: 1000, protein_g: 60, carb_g: null, fat_g: null }, margin: { kcal: 100, source: "padrao" }, meals: meals(),
  total: { counted_items: 2, missing_items: 1, kcal: 390, protein_g: 9, carb_g: 81, fat_g: 3.3, kcal_with_margin: 490, complete: false, incomplete_meals: ["Café da manhã"] },
  vs_target: { status: "abaixo", kcal_diff_min: -610, kcal_diff_max: -510, protein_g_diff: -51, carb_g_diff: null, fat_g_diff: null },
});

describe("DaySimulatorSheet (app, 'Simular meu dia')", () => {
  it("mostra total estimado, margem à parte, meta e o que ficou fora", () => {
    state.sim = sim(); state.calls = [];
    render(<DaySimulatorSheet open onOpenChange={() => undefined} />);
    expect(screen.getByTestId("sim-total-kcal")).toHaveTextContent("≈ 390 kcal");
    expect(screen.getByTestId("sim-estimated")).toHaveTextContent("Valores estimados");
    expect(screen.getByTestId("sim-margin")).toHaveTextContent("margem de preparo de 100 kcal");
    expect(screen.getByTestId("sim-margin")).toHaveTextContent("até ≈ 490 kcal");
    expect(screen.getByTestId("sim-target-message")).toHaveTextContent("abaixo da sua meta de 1.000 kcal");
    expect(screen.getByTestId("sim-missing")).toHaveTextContent("1 alimento ficou fora do total");
  });
  it("alimento sem quantidade fica fora e nunca aparece como 0 kcal; opção sem valores diz 'Sem informação nutricional'", () => {
    state.sim = sim();
    render(<DaySimulatorSheet open onOpenChange={() => undefined} />);
    expect(screen.getByTestId("sim-item-Café")).toHaveTextContent("sem quantidade, fora do total");
    expect(screen.getByTestId("sim-item-Café")).not.toHaveTextContent("0 kcal");
    expect(screen.getByTestId("sim-meal-cafe")).toHaveTextContent("Opção 2");
    expect(screen.getByTestId("sim-meal-cafe")).toHaveTextContent("Sem informação nutricional");
    expect(screen.getByTestId("sim-range")).toHaveTextContent("entre ≈ 120 e ≈ 413 kcal");
  });
  it("escolhe UMA opção por refeição (a opção 2 troca a 1) e a fruta pode ficar de fora; refeição principal não", () => {
    state.sim = sim(); state.calls = [];
    render(<DaySimulatorSheet open onOpenChange={() => undefined} />);
    const cafe = screen.getByTestId("sim-meal-cafe");
    expect(cafe).not.toHaveTextContent("Hoje não vou comer");
    const radios = screen.getAllByRole("radio");
    fireEvent.click(radios[1]);                                       // café, opção 2
    fireEvent.click(screen.getByRole("radio", { name: "Hoje não vou comer" }));
    expect(state.calls[state.calls.length - 1]).toEqual({ options: { cafe: 2, fruta: 0 }, optional: [] });
  });
  it("item opcional começa desmarcado e marcar manda o id", () => {
    state.sim = sim(); state.calls = [];
    render(<DaySimulatorSheet open onOpenChange={() => undefined} />);
    const box = screen.getByLabelText("Incluir Mel") as HTMLInputElement;
    expect(box.checked).toBe(false); fireEvent.click(box);
    expect(state.calls[state.calls.length - 1]).toEqual({ options: {}, optional: ["i3"] });
  });
  it("sem plano: mensagem simples; fechado: não calcula", () => {
    state.sim = { has_plan: false };
    render(<DaySimulatorSheet open onOpenChange={() => undefined} />);
    expect(screen.getByText("Você ainda não tem plano alimentar para simular.")).toBeInTheDocument();
    state.enabled = [];
    render(<DaySimulatorSheet open={false} onOpenChange={() => undefined} />);
    expect(state.enabled[state.enabled.length - 1]).toBe(false);
  });
  it("texto para leigo: sem emoji nem termo técnico, e diz que não muda o plano", () => {
    state.sim = sim();
    render(<DaySimulatorSheet open onOpenChange={() => undefined} />);
    const t = document.body.textContent ?? "";
    expect(t).not.toMatch(/\p{Extended_Pictographic}/u); expect(t).not.toMatch(/RPC|SQL|payload|null|undefined/);
    expect(t).toContain("não muda o seu plano");
  });
});
