import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({
  workouts: [] as unknown[],
  progress: null as unknown,
  record: vi.fn(async (..._a: unknown[]) => "sessao-1"),
  save: vi.fn(async (..._a: unknown[]) => undefined),
  clear: vi.fn(async () => undefined),
}));
vi.mock("@/lib/api", () => ({
  getMyWorkoutPlan: vi.fn(async () => api.workouts),
  getWorkoutProgress: vi.fn(async () => api.progress),
  recordWorkoutSession: (...a: unknown[]) => api.record(...a),
  saveWorkoutProgress: (...a: unknown[]) => api.save(...a),
  clearWorkoutProgress: () => api.clear(),
}));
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

beforeEach(() => { api.workouts = []; api.progress = null; api.record.mockClear(); api.save.mockClear(); api.clear.mockClear(); localStorage.clear(); });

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

  it("tela de fim: 'Compartilhar ou postar no mural' guarda os dados reais do treino para a tela de compartilhar", async () => {
    await start();
    fireEvent.click(await screen.findByRole("tab", { name: "Lista de exercícios" }));
    fireEvent.click(screen.getByTestId("goto-exercise-2"));
    await screen.findByRole("heading", { name: "Desenvolvimento" });
    fireEvent.click(screen.getByTestId("already-did-exercise"));
    await screen.findByText("Treino Concluído!", {}, { timeout: 2000 });
    fireEvent.click(screen.getByTestId("share-workout"));
    const d = JSON.parse(sessionStorage.getItem("vertexa:last-workout-share") ?? "null");
    expect(d.title).toContain("Treino");
    expect(d.sets).toBeGreaterThan(0);
    expect(d.exercises).toBe(3);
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

describe("Registro do treino feito (Quadro #3118)", () => {
  const heavy = (id: string, name: string) => ({ ...exercise(id, name), sets: [0, 1, 2].map(() => ({ reps: 12, weight: 20, completed: false })) });
  const plan = () => workout([heavy("e1", "Supino reto"), heavy("e2", "Crucifixo")], 10, 60);
  const saved = () => JSON.parse(localStorage.getItem("vertexa.treino-em-andamento.anon")!);
  const weights = () => screen.getAllByTestId("set-weight-input") as HTMLInputElement[];
  const reps = () => screen.getAllByTestId("set-reps-input") as HTMLInputElement[];
  const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });

  async function start() {
    await openWorkout(plan());
    fireEvent.click(await screen.findByTestId("open-exercise-0"));
    await screen.findByRole("heading", { name: "Supino reto" });
  }
  const concluir = () => fireEvent.click(screen.getByRole("button", { name: /Concluir série/ }));

  it("cada série vem preenchida com o prescrito; carga aceita vírgula e fica guardada", async () => {
    await start();
    expect(weights().map((i) => i.value)).toEqual(["20", "20", "20"]);
    expect(reps().map((i) => i.value)).toEqual(["12", "12", "12"]);
    type(weights()[0], "22,5");
    type(reps()[0], "10");
    concluir();
    await screen.findByRole("button", { name: "Próximo" });
    expect(saved().setLogs.e1[0]).toEqual({ weight: "22,5", reps: "10" });
    expect(saved().completedSets.e1).toEqual([true, false, false]);
  });

  it("carga ou repetições que não são número: mostra o motivo e não marca a série", async () => {
    await start();
    type(weights()[0], "abc");
    concluir();
    expect(await screen.findByTestId("set-error")).toHaveTextContent(/Confira a carga/);
    expect(saved().completedSets.e1).toEqual([false, false, false]);
    type(weights()[0], "0");
    expect(screen.queryByTestId("set-error")).toBeNull();
    type(reps()[0], "");
    concluir();
    expect(await screen.findByTestId("set-error")).toHaveTextContent(/Confira as repetições/);
    type(reps()[0], "15");
    concluir();
    expect(await screen.findByRole("button", { name: "Próximo" })).toBeInTheDocument();
    expect(saved().setLogs.e1[0]).toEqual({ weight: "0", reps: "15" });
  });

  it("'Adicionar série' cria uma série extra copiando a última, sem mexer no plano", async () => {
    await start();
    type(weights()[2], "25");
    fireEvent.click(screen.getByTestId("add-set"));
    expect(weights()).toHaveLength(4);
    expect(weights()[3].value).toBe("25");
    expect(reps()[3].value).toBe("12");
    expect(screen.getByText("Série extra")).toBeInTheDocument();
    expect(screen.getByText(/Série 1 de 4/)).toBeInTheDocument();
    expect(saved().setLogs.e1).toHaveLength(4);
    expect(saved().completedSets.e1).toEqual([false, false, false, false]);
    fireEvent.click(await screen.findByRole("tab", { name: "Lista de exercícios" }));
    expect(screen.getByTestId("goto-exercise-0")).toHaveTextContent("3 séries"); // o plano continua com 3
  });

  it("descanso: +15 s e −15 s mudam o contador e valem para o exercício; 'Pular descanso' segue para a próxima série", async () => {
    await start();
    concluir();
    expect(await screen.findByText("01:00")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("rest-plus"));
    expect(screen.getByText("01:15")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("rest-plus"));
    fireEvent.click(screen.getByTestId("rest-minus"));
    expect(screen.getByText("01:15")).toBeInTheDocument();
    expect(saved().restAdjust.e1).toBe(15);
    fireEvent.click(screen.getByTestId("rest-skip"));
    await waitFor(() => expect(screen.queryByTestId("rest-skip")).toBeNull());
    expect(screen.getByText(/Série 2 de 3/)).toBeInTheDocument();
    concluir(); // a próxima série do mesmo exercício já abre o descanso ajustado
    expect(await screen.findByText("01:15")).toBeInTheDocument();
  });

  it("descanso zerado pelo paciente segue direto para a próxima série, sem abrir descanso", async () => {
    await start();
    concluir();
    for (let i = 0; i < 4; i++) fireEvent.click(await screen.findByTestId("rest-minus")); // 60 → 0: o descanso acaba e segue
    await waitFor(() => expect(screen.queryByTestId("rest-minus")).toBeNull());
    expect(screen.getByText(/Série 2 de 3/)).toBeInTheDocument();
    expect(saved().restAdjust.e1).toBe(-60);
    concluir(); // descanso do exercício já está em 0: vai direto à série 3
    expect(await screen.findByText(/Série 3 de 3/)).toBeInTheDocument();
    expect(screen.queryByTestId("rest-minus")).toBeNull();
  });

  it("'Anotar' abre o campo (até 1000 caracteres) e a nota fica guardada com o treino", async () => {
    await start();
    expect(screen.queryByTestId("exercise-note-input")).toBeNull();
    fireEvent.click(screen.getByTestId("exercise-note-open"));
    const box = screen.getByTestId("exercise-note-input") as HTMLTextAreaElement;
    expect(box.maxLength).toBe(1000);
    type(box, "Ombro direito incomodou");
    expect(saved().notes.e1).toBe("Ombro direito incomodou");
    fireEvent.click(screen.getByTestId("exercise-note-open")); // fechar
    expect(screen.getByTestId("exercise-note-preview")).toHaveTextContent("Ombro direito incomodou");
    expect(screen.getByTestId("exercise-note-open")).toHaveTextContent("Editar anotação");
  });

  it("'Já fiz este exercício' marca as séries que faltam com o prescrito (a série já feita guarda o que foi feito)", async () => {
    await start();
    type(weights()[0], "30");
    concluir();
    await screen.findByRole("button", { name: "Próximo" });
    type(weights()[1], "99"); // digitado mas não marcado: volta ao prescrito
    fireEvent.click(screen.getByTestId("already-did-exercise-rest"));
    await screen.findByRole("heading", { name: "Crucifixo" });
    expect(saved().setLogs.e1).toEqual([{ weight: "30", reps: "12" }, { weight: "20", reps: "12" }, { weight: "20", reps: "12" }]);
    expect(saved().completedSets.e1).toEqual([true, true, true]);
  });

  async function runWholeWorkout() {
    await start();
    type(weights()[0], "22,5"); type(reps()[0], "10");
    fireEvent.click(screen.getByTestId("add-set"));            // 4 séries no 1º exercício
    fireEvent.click(screen.getByTestId("exercise-note-open"));
    type(screen.getByTestId("exercise-note-input"), "Sem dor");
    for (let i = 0; i < 4; i++) {
      concluir();
      fireEvent.click(await screen.findByRole("button", { name: "Próximo" }));
      await waitFor(() => expect(screen.queryByRole("button", { name: "Próximo" })).toBeNull());
    }
    await screen.findByRole("heading", { name: "Crucifixo" });
    fireEvent.click(screen.getByTestId("already-did-exercise")); // último exercício: fecha o treino
  }

  it("concluir envia o payload certo UMA vez só, com o client_id da sessão", async () => {
    await runWholeWorkout();
    expect(await screen.findByText("Treino Concluído!", {}, { timeout: 2000 })).toBeInTheDocument();
    await waitFor(() => expect(api.record).toHaveBeenCalledTimes(1));
    const p = api.record.mock.calls[0][0] as { clientId: string; workoutId: string; sets: { exerciseName: string; setIndex: number; weightKg: number; repsDone: number }[]; notes: unknown[] };
    expect(p.clientId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(p.workoutId).toBe("w2");
    const sup = p.sets.filter((s) => s.exerciseName === "Supino reto");
    expect(sup.map((s) => [s.setIndex, s.weightKg, s.repsDone])).toEqual([[1, 22.5, 10], [2, 20, 12], [3, 20, 12], [4, 20, 12]]);
    expect(p.sets.filter((s) => s.exerciseName === "Crucifixo")).toHaveLength(3);
    expect(p.notes).toEqual([{ workoutExerciseId: null, exerciseName: "Supino reto", note: "Sem dor" }]);
    expect(await screen.findByTestId("record-status")).toHaveTextContent("Treino salvo");
    expect(localStorage.getItem("vertexa.treino-pendente.anon")).toBeNull();
    await new Promise((r) => setTimeout(r, 300));
    expect(api.record).toHaveBeenCalledTimes(1); // nenhuma segunda gravação
    fireEvent.click(screen.getByRole("button", { name: /Continuar evolução/ }));
    await waitFor(() => expect(api.clear).toHaveBeenCalled());
    expect(localStorage.getItem("vertexa.treino-em-andamento.anon")).toBeNull();
  });

  it("rede falhou ao concluir: tenta de novo com o MESMO client_id e grava uma vez", async () => {
    api.record.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await runWholeWorkout();
    await screen.findByText("Treino Concluído!", {}, { timeout: 2000 });
    await waitFor(() => expect(api.record).toHaveBeenCalledTimes(2), { timeout: 4000 });
    const [a, b] = api.record.mock.calls.map((c) => (c[0] as { clientId: string }).clientId);
    expect(a).toBe(b);
    await waitFor(() => expect(screen.getByTestId("record-status")).toHaveTextContent("Treino salvo"));
    expect(localStorage.getItem("vertexa.treino-pendente.anon")).toBeNull();
  }, 10000);

  it("treino que ficou sem enviar é reenviado ao abrir a tela de novo", async () => {
    localStorage.setItem("vertexa.treino-pendente.anon", JSON.stringify({ clientId: "c-antigo", workoutId: "w2", workoutName: "B", performedOn: "2026-12-15", startedAt: null, completedAt: new Date().toISOString(), sets: [], notes: [] }));
    await openWorkout(plan());
    await waitFor(() => expect(api.record).toHaveBeenCalledTimes(1));
    expect((api.record.mock.calls[0][0] as { clientId: string }).clientId).toBe("c-antigo");
    await waitFor(() => expect(localStorage.getItem("vertexa.treino-pendente.anon")).toBeNull());
  });
});

describe("Ponto do treino no servidor (Quadro #3119)", () => {
  const heavy = (id: string, name: string) => ({ ...exercise(id, name), sets: [0, 1, 2].map(() => ({ reps: 12, weight: 20, completed: false })) });
  const plan = () => workout([heavy("e1", "Supino reto"), heavy("e2", "Crucifixo"), heavy("e3", "Desenvolvimento")], 10, 60);
  const session = (over: Record<string, unknown> = {}) => ({
    v: 2, workoutId: "w2", viewWorkoutId: "w2", screen: "execution", exerciseIndex: 2, setIndex: 0, completedSets: { e1: [true, true, true], e2: [true, true, true], e3: [false, false, false] },
    workoutStartTime: Date.now() - 600000, warmupIndex: 0, warmupCompleted: true, restEndsAt: null, savedAt: Date.now() - 1000,
    setLogs: { e3: [{ weight: "27,5", reps: "9" }, { weight: "20", reps: "12" }, { weight: "20", reps: "12" }] }, restAdjust: {}, notes: {}, clientId: "11111111-1111-4111-8111-111111111111", ...over,
  });
  const mount = () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(<QueryClientProvider client={qc}><MemoryRouter><WorkoutGuide /></MemoryRouter></QueryClientProvider>);
  };

  it("sem treino guardado neste aparelho, retoma o do servidor no mesmo exercício, com a carga já digitada", async () => {
    api.workouts = [plan()];
    api.progress = { workoutId: "w2", state: session(), updatedAt: new Date().toISOString() };
    mount();
    expect(await screen.findByRole("heading", { name: "Desenvolvimento" })).toBeInTheDocument();
    expect((screen.getAllByTestId("set-weight-input")[0] as HTMLInputElement).value).toBe("27,5");
    expect(JSON.parse(localStorage.getItem("vertexa.treino-em-andamento.anon")!).clientId).toBe("11111111-1111-4111-8111-111111111111");
  });

  it("servidor sem nada ou treino que saiu da ficha: abre a lista normal", async () => {
    api.workouts = [{ ...plan(), id: "outro" }];
    api.progress = { workoutId: "w2", state: session(), updatedAt: new Date().toISOString() };
    mount();
    expect(await screen.findByText("Meu Treino")).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 100));
    expect(screen.queryByTestId("resume-banner")).toBeNull();
  });

  it("servidor com mais de 12 h não volta", async () => {
    api.workouts = [plan()];
    api.progress = { workoutId: "w2", state: session({ savedAt: Date.now() - 13 * 3600_000 }), updatedAt: new Date().toISOString() };
    mount();
    expect(await screen.findByText("Meu Treino")).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 100));
    expect(screen.queryByTestId("resume-banner")).toBeNull();
  });

  it("com as duas, vale a mais recente: servidor mais novo troca o do aparelho", async () => {
    api.workouts = [plan()];
    localStorage.setItem("vertexa.treino-em-andamento.anon", JSON.stringify(session({ exerciseIndex: 0, savedAt: Date.now() - 60000 })));
    api.progress = { workoutId: "w2", state: session({ exerciseIndex: 2, savedAt: Date.now() - 1000 }), updatedAt: new Date().toISOString() };
    mount();
    expect(await screen.findByRole("heading", { name: "Desenvolvimento" })).toBeInTheDocument();
  });

  it("com as duas, vale a mais recente: o do aparelho mais novo fica", async () => {
    api.workouts = [plan()];
    localStorage.setItem("vertexa.treino-em-andamento.anon", JSON.stringify(session({ exerciseIndex: 1, savedAt: Date.now() - 1000 })));
    api.progress = { workoutId: "w2", state: session({ exerciseIndex: 2, savedAt: Date.now() - 60000 }), updatedAt: new Date().toISOString() };
    mount();
    expect(await screen.findByRole("heading", { name: "Crucifixo" })).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 150));
    expect(screen.getByRole("heading", { name: "Crucifixo" })).toBeInTheDocument();
  });

  it("sessão v1 guardada antes desta versão continua de onde parou", async () => {
    api.workouts = [plan()];
    const { setLogs: _s, restAdjust: _r, notes: _n, clientId: _c, ...v1 } = session({ v: 1 });
    localStorage.setItem("vertexa.treino-em-andamento.anon", JSON.stringify(v1));
    mount();
    expect(await screen.findByRole("heading", { name: "Desenvolvimento" })).toBeInTheDocument();
    expect((screen.getAllByTestId("set-weight-input")[0] as HTMLInputElement).value).toBe("20");
    expect(JSON.parse(localStorage.getItem("vertexa.treino-em-andamento.anon")!).v).toBe(2);
  });

  it("salva o ponto no servidor ~2 s depois de mudar e ao esconder o app", async () => {
    api.workouts = [plan()];
    await openWorkout(plan());
    fireEvent.click(await screen.findByTestId("open-exercise-0"));
    await screen.findByRole("heading", { name: "Supino reto" });
    fireEvent.change(screen.getAllByTestId("set-weight-input")[0], { target: { value: "24" } });
    expect(api.save).not.toHaveBeenCalled(); // espera o fim da digitação
    await waitFor(() => expect(api.save).toHaveBeenCalled(), { timeout: 3500 });
    const [workoutId, state] = api.save.mock.calls[api.save.mock.calls.length - 1] as [string, { v: number; clientId: string; setLogs: Record<string, { weight: string }[]> }];
    expect(workoutId).toBe("w2");
    expect(state.v).toBe(2);
    expect(state.setLogs.e1[0].weight).toBe("24");
    expect(state.clientId).toMatch(/^[0-9a-f-]{36}$/);
    const before = api.save.mock.calls.length;
    fireEvent.change(screen.getAllByTestId("set-reps-input")[0], { target: { value: "9" } });
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(api.save.mock.calls.length).toBe(before + 1); // saiu do app: não espera os 2 s
    expect((api.save.mock.calls[before][1] as { setLogs: Record<string, { reps: string }[]> }).setLogs.e1[0].reps).toBe("9");
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  }, 8000);

  it("sem treino começado não grava ponto no servidor", async () => {
    api.workouts = [plan()];
    await openWorkout(plan());
    await screen.findByTestId("detail-exercises");
    await new Promise((r) => setTimeout(r, 2300));
    expect(api.save).not.toHaveBeenCalled();
  }, 6000);
});
