import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({ workouts: [] as unknown[] }));
vi.mock("@/lib/api", () => ({ getMyWorkoutPlan: vi.fn(async () => api.workouts) }));
vi.mock("@/lib/eventTracker", () => ({ tracker: { track: vi.fn() } }));
vi.mock("@/components/BottomNav", () => ({ default: () => null }));
vi.mock("@/components/ExerciseThumb", () => ({ default: () => null }));
vi.mock("@/components/EffortPicker", () => ({ default: () => null }));
vi.mock("@/components/EducatorNote", () => ({ default: () => null }));

const { default: WorkoutGuide } = await import("./WorkoutGuide");

const set = () => ({ reps: 10, weight: 0, completed: false });
const exercise = (id: string, name: string) => ({ id, name, muscleGroups: ["Peito"], sets: [set(), set(), set()], restSeconds: 60, gifUrl: "" });
const workout = (exercises: unknown[], minutes: number, kcal: number) => ({
  id: "w2", letter: "B", name: "Peito", muscleGroup: "", dayOfWeek: "Ter", dayIndex: 2, exercises, estimatedMinutes: minutes, estimatedCalories: kcal, completed: false,
});

async function openWorkout(w: unknown) {
  api.workouts = [w];
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <WorkoutGuide />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByTestId("workout-w2"));
}

beforeEach(() => { api.workouts = []; localStorage.clear(); });

describe("Treino aberto no app", () => {
  it("1 exercício: mostra 1 exercício e o tempo estimado; nada de 0 Min / 0 kcal nem '5 exercícios' (a preparação diz 'movimentos de preparação')", async () => {
    await openWorkout(workout([exercise("e1", "Supino reto")], 5, 30));
    expect(await screen.findByTestId("detail-exercises")).toHaveTextContent("1 exercício");
    expect(screen.getByTestId("detail-minutes")).toHaveTextContent("~5 min");
    expect(screen.getByTestId("detail-kcal")).toHaveTextContent("~30 kcal");
    expect(document.body.textContent).not.toMatch(/\b0 Min|\b0 kcal/);
    expect(screen.queryByText(/5 exercícios/)).toBeNull();
    expect(screen.getByText(/movimentos de preparação/)).toBeInTheDocument();
  });
  it("sem dado de tempo e de calorias, esconde em vez de mostrar zero", async () => {
    await openWorkout(workout([exercise("e1", "Supino reto")], 0, 0));
    await screen.findByTestId("detail-exercises");
    expect(screen.queryByTestId("detail-minutes")).toBeNull();
    expect(screen.queryByTestId("detail-kcal")).toBeNull();
  });
  it("tocar na linha do exercício abre o exercício (mesmo destino do 'Pular para o treino', posicionado nele)", async () => {
    await openWorkout(workout([exercise("e1", "Supino reto"), exercise("e2", "Crucifixo")], 10, 60));
    fireEvent.click(await screen.findByTestId("open-exercise-1"));
    expect(await screen.findByRole("heading", { name: "Crucifixo" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Supino reto" })).toBeNull();
  });
  it("'Pular para o treino' segue abrindo no primeiro exercício", async () => {
    await openWorkout(workout([exercise("e1", "Supino reto"), exercise("e2", "Crucifixo")], 10, 60));
    fireEvent.click(await screen.findByRole("button", { name: /Pular para o treino/ }));
    expect(await screen.findByRole("heading", { name: "Supino reto" })).toBeInTheDocument();
  });
});

describe("Séries por tipo e RIR (Quadro #2694)", () => {
  const withPlan = { ...exercise("e1", "Supino reto"), setPlan: "1 aquecimento · 3×8-12 · última drop-set", rir: "1-2" };
  it("lista e execução mostram séries por tipo e RIR; exercício de plano antigo segue com o texto de sempre", async () => {
    await openWorkout(workout([withPlan, exercise("e2", "Crucifixo")], 10, 60));
    expect(await screen.findByTestId("open-exercise-0")).toHaveTextContent("1 aquecimento · 3×8-12 · última drop-set · RIR 1-2");
    expect(screen.getByTestId("open-exercise-1")).toHaveTextContent("3 séries • 10 reps");
    fireEvent.click(await screen.findByRole("button", { name: /Pular para o treino/ }));
    expect(await screen.findByTestId("exec-set-plan")).toHaveTextContent("1 aquecimento · 3×8-12 · última drop-set · RIR 1-2");
  });
  it("plano antigo não mostra a linha de séries por tipo na execução", async () => {
    await openWorkout(workout([exercise("e1", "Supino reto")], 10, 60));
    fireEvent.click(await screen.findByRole("button", { name: /Pular para o treino/ }));
    await screen.findByRole("heading", { name: "Supino reto" });
    expect(screen.queryByTestId("exec-set-plan")).toBeNull();
  });
});

describe("Retomar o treino de onde parou (Quadro #2573)", () => {
  const three = () => workout([exercise("e1", "Supino reto"), exercise("e2", "Crucifixo"), exercise("e3", "Desenvolvimento")], 10, 60);

  function mount() {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <WorkoutGuide />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  async function reachThirdExercise() {
    await openWorkout(three());
    fireEvent.click(await screen.findByTestId("open-exercise-2"));
    expect(await screen.findByRole("heading", { name: "Desenvolvimento" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Concluir série/ }));
  }

  beforeEach(() => localStorage.clear());

  it("atualizar a página no meio do treino volta ao mesmo treino, exercício e série marcada", async () => {
    await reachThirdExercise();
    cleanup();
    api.workouts = [three()];
    mount();
    expect(await screen.findByRole("heading", { name: "Desenvolvimento" })).toBeInTheDocument();
    expect(screen.queryByText("Meu Treino")).toBeNull();
  });

  it("voltar ao detalhe mostra 'Continuar treino' com o ponto; 'Recomeçar do início' zera", async () => {
    await reachThirdExercise();
    cleanup();
    api.workouts = [three()];
    mount();
    await screen.findByRole("heading", { name: "Desenvolvimento" });
    fireEvent.click(screen.getAllByRole("button").find((b) => b.querySelector("svg") && b.className.includes("w-9 h-9"))!);
    expect(await screen.findByTestId("resume-workout")).toHaveTextContent("Continuar treino");
    expect(screen.getByText(/exercício 3 de 3 · 1 de 9 séries feitas/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Recomeçar do início" }));
    expect(await screen.findByRole("heading", { name: "Supino reto" })).toBeInTheDocument();
  });

  it("na lista, o aviso 'Continuar o Treino B' leva de volta ao exercício", async () => {
    await reachThirdExercise();
    const saved = JSON.parse(localStorage.getItem("vertexa.treino-em-andamento.anon")!);
    localStorage.setItem("vertexa.treino-em-andamento.anon", JSON.stringify({ ...saved, viewWorkoutId: null, screen: "list" }));
    cleanup();
    api.workouts = [three()];
    mount();
    const banner = await screen.findByTestId("resume-banner");
    expect(banner).toHaveTextContent("Continuar o Treino B");
    expect(banner).toHaveTextContent("Exercício 3 de 3 · 1 de 9 séries feitas");
    fireEvent.click(banner);
    expect(await screen.findByRole("heading", { name: "Desenvolvimento" })).toBeInTheDocument();
  });

  it("treino guardado há mais de 12 h não volta", async () => {
    await reachThirdExercise();
    const saved = JSON.parse(localStorage.getItem("vertexa.treino-em-andamento.anon")!);
    localStorage.setItem("vertexa.treino-em-andamento.anon", JSON.stringify({ ...saved, savedAt: Date.now() - 13 * 3600 * 1000 }));
    cleanup();
    api.workouts = [three()];
    mount();
    expect(await screen.findByText("Meu Treino")).toBeInTheDocument();
    expect(screen.queryByTestId("resume-banner")).toBeNull();
  });

  it("treino que saiu da ficha não volta", async () => {
    await reachThirdExercise();
    cleanup();
    api.workouts = [{ ...three(), id: "outro" }];
    mount();
    expect(await screen.findByText("Meu Treino")).toBeInTheDocument();
    expect(screen.queryByTestId("resume-banner")).toBeNull();
  });

  it("dia sem exercício de série (#2693): mostra estado vazio, sem iniciar treino, sem lista nem '0 exercícios'", async () => {
    const w = { ...workout([], 0, 0), blocks: [{ id: "b1", kind: "cardio", name: "Esteira", summary: "20 min" }] };
    await openWorkout(w);
    expect(await screen.findByTestId("detail-empty")).toHaveTextContent("Nenhum exercício neste treino.");
    expect(screen.queryByText(/Iniciar treino principal|Pular para o treino|Começar preparação/)).toBeNull();
    expect(screen.queryByTestId("detail-exercises")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Exercícios" })).toBeNull();
    expect(screen.getByTestId("detail-blocks")).toBeInTheDocument();
  });
});

describe("'Já fiz' e ir direto pela lista (Quadro #2574)", () => {
  const three = () => workout([exercise("e1", "Supino reto"), exercise("e2", "Crucifixo"), exercise("e3", "Desenvolvimento")], 10, 60);
  const saved = () => JSON.parse(localStorage.getItem("vertexa.treino-em-andamento.anon")!);

  async function start() {
    await openWorkout(three());
    fireEvent.click(await screen.findByTestId("open-exercise-0"));
    await screen.findByRole("heading", { name: "Supino reto" });
  }

  it("'Já fiz' marca as séries que faltam, sem descanso, e vai ao próximo; o ponto guardado e a barra refletem", async () => {
    await start();
    fireEvent.click(screen.getByRole("button", { name: /Concluir série/ })); // 1 de 3, abre descanso
    fireEvent.click(await screen.findByRole("button", { name: "Próximo" }));
    fireEvent.click(await screen.findByTestId("already-did-exercise"));
    expect(await screen.findByRole("heading", { name: "Crucifixo" })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Próximo" })).toBeNull()); // sem descanso
    expect(screen.getByText(/Série 1 de 3/)).toBeInTheDocument();
    const s = saved();
    expect(s.completedSets.e1).toEqual([true, true, true]);
    expect(s.completedSets.e2).toEqual([false, false, false]);
    expect(s.exerciseIndex).toBe(1);
    expect(s.setIndex).toBe(0);
  });

  it("'Já fiz' no último exercício fecha o treino pela tela de fim", async () => {
    await start();
    fireEvent.click(await screen.findByRole("tab", { name: "Lista de exercícios" }));
    fireEvent.click(screen.getByTestId("goto-exercise-2"));
    await screen.findByRole("heading", { name: "Desenvolvimento" });
    fireEvent.click(screen.getByTestId("already-did-exercise"));
    expect(await screen.findByText("Treino Concluído!", {}, { timeout: 2000 })).toBeInTheDocument();
    expect(localStorage.getItem("vertexa.treino-em-andamento.anon")).toBeNull();
  });

  it("lista: tocar leva ao exercício na primeira série não feita, encerra o descanso e mostra 'Feito' só nos feitos", async () => {
    await start();
    fireEvent.click(screen.getByRole("button", { name: /Concluir série/ }));
    expect(await screen.findByRole("button", { name: "Próximo" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Lista de exercícios" }));
    expect(screen.queryByText("Feito")).toBeNull();
    fireEvent.click(screen.getByTestId("goto-exercise-2")); // pular não marca o 2º nem o 1º
    expect(await screen.findByRole("heading", { name: "Desenvolvimento" })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Próximo" })).toBeNull());
    expect(saved().completedSets.e2).toEqual([false, false, false]);
    expect(saved().completedSets.e1).toEqual([true, false, false]);
  });

  it("descanso: 'Já fiz este exercício' fecha o exercício sem passar série por série (Quadro #3120)", async () => {
    await start();
    fireEvent.click(screen.getByRole("button", { name: /Concluir série/ })); // 1 de 3, abre descanso
    expect(await screen.findByRole("button", { name: "Próximo" })).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("already-did-exercise-rest"));
    expect(await screen.findByRole("heading", { name: "Crucifixo" })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Próximo" })).toBeNull());
    expect(saved().completedSets.e1).toEqual([true, true, true]);
    expect(saved().exerciseIndex).toBe(1);
  });

  it("tocar no 'Próximo exercício' vai a ele sem marcar as séries que faltam (Quadro #3120)", async () => {
    await start();
    fireEvent.click(screen.getByRole("button", { name: /Concluir série/ }));
    fireEvent.click(await screen.findByRole("button", { name: /Ir para o próximo exercício: Crucifixo/ }));
    expect(await screen.findByRole("heading", { name: "Crucifixo" })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Próximo" })).toBeNull());
    expect(screen.getByText(/Série 1 de 3/)).toBeInTheDocument();
    expect(saved().completedSets.e1).toEqual([true, false, false]);
    expect(saved().exerciseIndex).toBe(1);
  });

  it("lista: exercício feito mostra 'Feito' e tocar no parcial volta na série pendente", async () => {
    await start();
    fireEvent.click(screen.getByTestId("already-did-exercise")); // e1 feito, vai ao e2
    await screen.findByRole("heading", { name: "Crucifixo" });
    fireEvent.click(screen.getByRole("button", { name: /Concluir série/ })); // e2 série 1
    fireEvent.click(screen.getByRole("tab", { name: "Lista de exercícios" }));
    expect(screen.getAllByText("Feito")).toHaveLength(1);
    fireEvent.click(screen.getByTestId("goto-exercise-1"));
    expect(await screen.findByText(/Série 2 de 3/)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Estatísticas" })).toHaveAttribute("aria-selected", "true");
  });
});
