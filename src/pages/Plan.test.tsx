import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({
  workouts: [] as unknown[],
  supplements: [] as unknown[],
  intakes: [] as unknown[],
  completions: [] as unknown[],
  nutrition: null as unknown,
  register: vi.fn(async () => undefined),
  simulate: vi.fn(async () => ({ has_plan: false })),
  optionToday: {} as Record<string, number>,
  done: new Set<string>(),
}));

vi.mock("@/lib/api", () => ({
  getMyNutritionPlan: vi.fn(async () => api.nutrition),
  getMealsDoneToday: vi.fn(async () => api.done),
  toggleMealDone: vi.fn(),
  registerMealOption: api.register,
  getMealOptionsToday: vi.fn(async () => api.optionToday),
  getMySupplements: vi.fn(async () => api.supplements),
  getSupplementsTakenToday: vi.fn(async () => new Set<string>()),
  getSupplementIntakesWeek: vi.fn(async () => api.intakes),
  getWorkoutCompletionsSince: vi.fn(async () => api.completions),
  toggleSupplementTaken: vi.fn(),
  getMyWorkoutPlan: vi.fn(async () => api.workouts),
  getMyNutritionSimulation: api.simulate,
}));

vi.mock("@/lib/api/foodLog", async () => ({
  ...(await vi.importActual<typeof import("@/lib/api/foodLog")>("@/lib/api/foodLog")),
  getMyFoodDiary: vi.fn(async () => ({ has_plan: true, plan_title: "Plano", notice: "n", from: "2026-12-01", to: "2026-12-10", target: { kcal: 2000, protein_g: null, carb_g: null, fat_g: null }, days: [] })),
}));

const { default: Plan } = await import("./Plan");
const { NO_WORKOUT_PLAN_TITLE } = await import("@/components/NoPrescriptionYet");

const WORKOUT = {
  id: "w1",
  letter: "A",
  name: "Superior",
  dayOfWeek: "Segunda",
  dayIndex: 1,
  estimatedMinutes: 50,
  exercises: [],
};

function renderPlan() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Plan />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  api.workouts = [];
  api.supplements = [];
  api.intakes = [];
  api.completions = [];
  api.nutrition = null;
  api.register.mockClear(); api.optionToday = {}; api.done = new Set<string>();
});

describe("Meu Plano / aba Treino (WP-APP-4 item 6)", () => {
  // O card afirmava "Veja sua ficha completa..." mesmo para quem não tem ficha; a paciente só
  // descobria a ausência depois de tocar e cair no vazio do /workout-guide.
  it("sem ficha publicada: estado vazio, sem card e sem 'Abrir meu treino'", async () => {
    api.workouts = [];
    renderPlan();
    fireEvent.click(screen.getByText("Treino"));

    expect(await screen.findByText(NO_WORKOUT_PLAN_TITLE)).toBeInTheDocument();
    expect(screen.queryByText("Abrir treino")).not.toBeInTheDocument();
    expect(screen.queryByText("Guia de Treino Interativo")).not.toBeInTheDocument();
  });

  it("com ficha publicada: o card volta inteiro", async () => {
    api.workouts = [WORKOUT];
    renderPlan();
    fireEvent.click(screen.getByText("Treino"));

    expect(await screen.findByText("Abrir treino")).toBeInTheDocument();
    expect(screen.queryByText(NO_WORKOUT_PLAN_TITLE)).not.toBeInTheDocument();
  });
});

describe("Meu Plano / aba de dicas (WP-APP-4 item 4)", () => {
  it("a aba se chama 'Dicas gerais' — a diferença aparece antes de ela abrir", () => {
    renderPlan();
    expect(screen.getByText("Dicas gerais")).toBeInTheDocument();
  });

  it("dentro, o rótulo diz que não é prescrição do profissional dela", async () => {
    renderPlan();
    fireEvent.click(screen.getByText("Dicas gerais"));

    expect(await screen.findByText("Orientações gerais")).toBeInTheDocument();
    expect(screen.getByText(/não substituem a prescrição da sua equipe/i)).toBeInTheDocument();
  });

  it("as quatro orientações continuam lá — o WP rotula, não apaga", async () => {
    renderPlan();
    fireEvent.click(screen.getByText("Dicas gerais"));

    expect(await screen.findByText("Hidratação")).toBeInTheDocument();
    expect(screen.getByText("Sono reparador")).toBeInTheDocument();
    expect(screen.getByText("Alimentação consciente")).toBeInTheDocument();
    expect(screen.getByText("Estresse")).toBeInTheDocument();
  });
});

describe("Meu Plano / aba Suplementos — semana (PDF do Ernâni, tela 24)", () => {
  const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const SUP = { id: "s1", patient_id: "p", name: "Creatina", dose: "6 g", time_label: "Manhã", order_index: 0, kind: "supplement", brand: null, notes: null, reminder_time: null, created_at: new Date(2026, 0, 1).toISOString() };

  it("mostra a adesão da semana e a linha dos 7 dias", async () => {
    api.supplements = [SUP];
    const today = new Date(); const y = new Date(); y.setDate(y.getDate() - 1);
    api.intakes = [{ supplement_id: "s1", taken_on: ymd(today) }, { supplement_id: "s1", taken_on: ymd(y) }];
    renderPlan();
    fireEvent.click(screen.getByText("Suplem."));
    expect(await screen.findByText("Adesão da semana")).toBeInTheDocument();
    expect(await screen.findByText("2/7")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Semana de Creatina" })).toBeInTheDocument();
  });

  it("sem suplementos: nada de adesão", async () => {
    renderPlan();
    fireEvent.click(screen.getByText("Suplem."));
    expect(await screen.findByText(/Nenhum suplemento ou medicamento/)).toBeInTheDocument();
    expect(screen.queryByText("Adesão da semana")).not.toBeInTheDocument();
  });
});

describe("Meu Plano / Treino — 'feito' na semana (PDF do Ernâni, tela 20)", () => {
  it("o treino concluído na semana aparece como feito, com o contador", async () => {
    api.workouts = [WORKOUT];
    api.completions = [{ created_at: new Date().toISOString(), workoutId: (WORKOUT as { id: string }).id }];
    renderPlan();
    fireEvent.click(screen.getByText("Treino"));
    expect(await screen.findByText("✓ feito")).toBeInTheDocument();
    expect(screen.getByTestId("week-done-count")).toHaveTextContent("1 de 1 feitos");
  });
  it("conclusão de outro treino não marca este", async () => {
    api.workouts = [WORKOUT];
    api.completions = [{ created_at: new Date().toISOString(), workoutId: "outro" }];
    renderPlan();
    fireEvent.click(screen.getByText("Treino"));
    expect(await screen.findByTestId("week-done-count")).toHaveTextContent("0 de 1 feitos");
    expect(screen.queryByText("✓ feito")).not.toBeInTheDocument();
  });
});

const MEAL = { id: "m1", time: "09:00", name: "Café da manhã", items: ["Leite 200 mL"], calories: 325, done: false,
  options: [{ items: ["Pão integral 2 fatias", "Ovos 2"], calories: 330 }, { items: ["Tapioca 40 g"], calories: 310 }] };

describe("Plano › Alimentar — Simular meu dia (Quadro #2055, Entrega 4)", () => {
  it("com plano, o botão 'Simular meu dia' abre a simulação (uma chamada, escolha vazia); sem plano o botão não existe", async () => {
    api.nutrition = null;
    const { unmount } = renderPlan();
    await screen.findAllByText(/ainda não/i);
    expect(screen.queryByTestId("open-day-simulator")).not.toBeInTheDocument();
    unmount();
    api.nutrition = { title: "Plano", status: "active", meals: [MEAL] };
    api.simulate.mockClear();
    renderPlan();
    const btn = await screen.findByTestId("open-day-simulator");
    expect(btn).toHaveTextContent("Simular meu dia");
    expect(api.simulate).not.toHaveBeenCalled();           // a conta só roda quando a folha abre
    fireEvent.click(btn);
    expect(await screen.findByText("Você ainda não tem plano alimentar para simular.")).toBeInTheDocument();
    expect(api.simulate).toHaveBeenCalledWith({ options: {}, optional: [] });
  });
});

describe("Plano › Alimentar — Registrar o que comi e Meu diário (Quadro #2575)", () => {
  it("os dois botões aparecem com plano e sem plano; abrem o registro e o diário", async () => {
    api.nutrition = null;
    const { unmount } = renderPlan();
    await screen.findAllByText(/ainda não/i);
    expect(screen.getByTestId("open-food-log")).toHaveTextContent("Registrar o que comi");
    expect(screen.getByTestId("open-food-diary")).toHaveTextContent("Meu diário");
    unmount();
    api.nutrition = { title: "Plano", status: "active", meals: [MEAL] };
    renderPlan();
    fireEvent.click(await screen.findByTestId("open-food-log"));
    expect(await screen.findByTestId("food-text")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Comi o do plano" })).toBeInTheDocument();   // com plano: marcar a refeição do plano dentro do registro
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    fireEvent.click(screen.getByTestId("open-food-diary"));
    expect(await screen.findByTestId("diary-summary")).toBeInTheDocument();
    expect(screen.getByTestId("diary-empty")).toHaveTextContent("Nada registrado neste dia ainda.");
  });
});

describe("Plano › Alimentar — opções de troca (tela 19 do PDF do Ernâni)", () => {
  it("sem alternativas cadastradas não mostra 'Ver opções'", async () => {
    api.nutrition = { title: "Plano", status: "active", meals: [{ ...MEAL, options: [] }] };
    renderPlan();
    expect(await screen.findByText("Café da manhã")).toBeInTheDocument();
    expect(screen.queryByText("Ver opções")).not.toBeInTheDocument();
  });
  it("abre o painel com a opção atual destacada e as alternativas com kcal", async () => {
    api.nutrition = { title: "Plano", status: "active", meals: [MEAL] };
    renderPlan();
    fireEvent.click(await screen.findByText("Ver opções"));
    expect(await screen.findByText("Opção 1 · atual")).toBeInTheDocument();
    expect(screen.getByText("Opção 2")).toBeInTheDocument();
    expect(screen.getByText("330 kcal")).toBeInTheDocument();
    expect(screen.getByText("Pão integral 2 fatias · Ovos 2")).toBeInTheDocument();
  });
  it("'Usar opção selecionada' registra a opção escolhida (2) e não a original", async () => {
    api.nutrition = { title: "Plano", status: "active", meals: [MEAL] };
    renderPlan();
    fireEvent.click(await screen.findByText("Ver opções"));
    fireEvent.click(await screen.findByText("Opção 3"));
    fireEvent.click(screen.getByText("Usar opção selecionada"));
    await vi.waitFor(() => expect(api.register).toHaveBeenCalledWith({ mealId: "m1", optionIndex: 3 }));
  });
  it("refeição feita com a opção 2 mostra os itens e a kcal dela, com o aviso", async () => {
    api.nutrition = { title: "Plano", status: "active", meals: [MEAL] };
    api.done = new Set(["m1"]); api.optionToday = { m1: 2 };
    renderPlan();
    expect(await screen.findByTestId("meal-used-option")).toHaveTextContent("Opção 2 usada hoje");
    expect(screen.getByText("• Pão integral 2 fatias")).toBeInTheDocument();
    expect(screen.getByText("330 kcal")).toBeInTheDocument();
    expect(screen.queryByText("• Leite 200 mL")).not.toBeInTheDocument();
  });
});
