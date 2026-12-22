import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/lib/supabase", async () => ({ supabase: (await import("./testSupabase")).fake.client }));
vi.mock("@/lib/api/patient", () => ({ getMyPatientId: vi.fn(async () => "pat1") }));
vi.mock("@/lib/eventTracker", () => ({ tracker: { track: vi.fn() } }));

const { fake, planTables } = await import("./testSupabase");
const { default: Plan51Tab } = await import("./Plan51Tab");
const { default: MealScreen } = await import("./MealScreen");
const { default: DiaryScreen } = await import("./DiaryScreen");
const { default: PlannerScreen } = await import("./PlannerScreen");

const TODAY = "2026-12-17";
const log = (mealId: string, at: string, extra: Record<string, unknown> = {}) => ({ id: `l-${mealId}`, patient_id: "pat1", meal_id: mealId, consumed_on: TODAY, consumed_at: `${TODAY}T${at}:00`, option_index: null, ...extra });

function Spy() { const l = useLocation(); return <div data-testid="loc">{l.pathname}|{JSON.stringify(l.state)}</div>; }
function renderAt(entry: string | { pathname: string; state: unknown } = "/plan") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[entry]}>
        <Spy />
        <Routes>
          <Route path="/plan" element={<Plan51Tab />} />
          <Route path="/plan/refeicao/:mealId" element={<MealScreen />} />
          <Route path="/plan/diario" element={<DiaryScreen />} />
          <Route path="/plan/planejar" element={<PlannerScreen />} />
          <Route path="/plano/foto" element={<div>TELA DA FOTO</div>} />
          <Route path="/team-chat" element={<div>CHAT</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 17, 16, 5)); // quinta, 16:05: a refeição da hora é o Lanche (16:00)
  localStorage.clear();
  fake.seed(planTables({ logs: [log("m-cafe", "07:10"), log("m-almoco", "12:40")] }));
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("Tela 1 · Plano do dia", () => {
  it("exemplo do aceite: meta 1.940, Café B1 (453) + Almoço A1 (570) → 917 restante e '1.023 de 1.940 · 53%'", async () => {
    renderAt();
    expect(await screen.findByTestId("p51-remaining")).toHaveTextContent("917");
    expect(screen.getByTestId("p51-progress")).toHaveTextContent("1.023 de 1.940 da meta · 53%");
    expect(screen.queryByTestId("p51-over")).toBeNull();
    // macros "de N g" com a meta da nutricionista
    expect(screen.getByTestId("p51-macro-Proteína")).toHaveTextContent("de 145 g");
  });

  it("status da lista: feita (✓, com código e kcal da opção), pendente (tracejado) e borda na refeição da hora", async () => {
    renderAt();
    const cafe = await screen.findByTestId("p51-meal-m-cafe");
    expect(cafe).toHaveAttribute("data-state", "done");
    expect(cafe).toHaveTextContent("07:00 · B1");
    expect(cafe).toHaveTextContent("453");
    expect(within(cafe).getByLabelText("Feita")).toBeInTheDocument();
    const lanche = screen.getByTestId("p51-meal-m-lanche");
    expect(lanche).toHaveAttribute("data-state", "pending");
    expect(lanche).toHaveAttribute("data-current", "1");
    expect(lanche).toHaveTextContent("4 opções");
    expect(lanche).toHaveTextContent("≈260");
    expect(within(lanche).getByLabelText("Pendente")).toBeInTheDocument();
    expect(screen.getByTestId("p51-meal-m-jantar")).toHaveAttribute("data-current", "0");
  });

  it("passou do total: restante 0 e 'N kcal acima' (nunca número negativo)", async () => {
    fake.seed(planTables({ logs: [log("m-cafe", "07:10"), log("m-almoco", "12:40", { option_index: 4 }), log("m-lanche", "16:00"), log("m-jantar", "20:00")] }));
    renderAt();
    expect(await screen.findByTestId("p51-remaining")).toHaveTextContent(/^0$/);
    expect(screen.getByTestId("p51-over")).toHaveTextContent("70 kcal acima"); // 453+615+270+672 = 2010
    expect(document.body.textContent).not.toMatch(/-\d+\s*kcal/);
  });

  it("sem plano: mensagem do protótipo, botão para falar com a nutricionista e nenhum número", async () => {
    fake.seed(planTables({ noPlan: true }));
    renderAt();
    expect(await screen.findByText("Seu plano alimentar ainda não chegou")).toBeInTheDocument();
    expect(screen.getByText("Assim que a sua nutricionista enviar, ele aparece aqui com as refeições do dia.")).toBeInTheDocument();
    expect(screen.queryByTestId("p51-remaining")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Falar com a nutricionista" }));
    expect(await screen.findByText("CHAT")).toBeInTheDocument();
  });

  it("Registrar abre a escolha (só o X fecha): plano → refeição da hora; foto → /plano/foto; escrever → Tela 3", async () => {
    renderAt();
    fireEvent.click(await screen.findByTestId("p51-register"));
    const sheet = await screen.findByTestId("p51-register-sheet");
    expect(within(sheet).getByText("Marcar do meu plano")).toBeInTheDocument();
    expect(within(sheet).getByText("Tirar foto do prato")).toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: "Fechar" })).toBeInTheDocument();
    fireEvent.click(within(sheet).getByText("Escrever o que comi"));
    expect(await screen.findByTestId("p51-outra-sheet")).toBeInTheDocument();
    cleanup();

    renderAt();
    fireEvent.click(await screen.findByTestId("p51-register"));
    fireEvent.click(within(await screen.findByTestId("p51-register-sheet")).getByText("Tirar foto do prato"));
    expect(await screen.findByText("TELA DA FOTO")).toBeInTheDocument();
    cleanup();

    renderAt();
    fireEvent.click(await screen.findByTestId("p51-register"));
    fireEvent.click(within(await screen.findByTestId("p51-register-sheet")).getByText("Marcar do meu plano"));
    expect(await screen.findByTestId("p51-meal-screen")).toHaveTextContent("Lanche da tarde");
  });

  it("estado vindo da foto: { toast, link } mostra o aviso de 3 s com 'Ver no diário' e limpa o state; { open } abre a Tela 3", async () => {
    renderAt({ pathname: "/plan", state: { toast: "Almoço registrado", link: "diario" } });
    const toast = await screen.findByTestId("p51-toast");
    expect(toast).toHaveTextContent("Almoço registrado");
    await waitFor(() => expect(screen.getByTestId("loc")).toHaveTextContent("/plan|null"));
    fireEvent.click(within(toast).getByText("Ver no diário"));
    expect(await screen.findByTestId("p51-diary")).toBeInTheDocument();
    cleanup();

    renderAt({ pathname: "/plan", state: { open: "comi-outra" } });
    expect(await screen.findByTestId("p51-outra-sheet")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("loc")).toHaveTextContent("/plan|null"));
  });
});

describe("Tela 2 · Refeição aberta", () => {
  it("Comi esta grava a opção (porção 1), volta ao Plano com aviso de 3 s; reaberta mostra Registrado + Desfazer", async () => {
    renderAt("/plan/refeicao/m-lanche");
    fireEvent.click(await screen.findByTestId("p51-eat"));
    const toast = await screen.findByTestId("p51-toast");
    expect(toast).toHaveTextContent("Lanche da tarde registrado · L1 · 270 kcal");
    expect(within(toast).getByText("Ver no diário")).toBeInTheDocument();
    expect(fake.writes.filter((w) => w.table === "meal_logs").map((w) => w.op)).toEqual(["delete", "insert"]);
    expect(fake.writes.find((w) => w.op === "insert")?.row).toMatchObject({ meal_id: "m-lanche", option_index: null, source: "app" });
    expect(fake.writes.find((w) => w.op === "insert")?.row).not.toHaveProperty("portion");
    // restante atualizado: 917 − 270
    await waitFor(() => expect(screen.getByTestId("p51-remaining")).toHaveTextContent("647"));
    // reabre: Registrado + Desfazer
    fireEvent.click(screen.getByTestId("p51-meal-m-lanche"));
    expect(await screen.findByTestId("p51-registered")).toHaveTextContent("Registrado");
    expect(screen.queryByTestId("p51-eat")).toBeNull();
    expect(screen.getByTestId("p51-undo-line")).toHaveTextContent(/Registrado às 16:05/);
    fireEvent.click(screen.getByText("Desfazer"));
    await waitFor(() => expect(screen.getByTestId("p51-eat")).toBeInTheDocument());
    expect(fake.writes.filter((w) => w.op === "delete" && w.table === "meal_logs").length).toBe(2); // 1 do registrar + 1 do desfazer
    expect(fake.tables.meal_logs.some((r) => r.meal_id === "m-lanche")).toBe(false);
  });

  it("aviso some sozinho em 3 s", async () => {
    renderAt("/plan/refeicao/m-lanche");
    fireEvent.click(await screen.findByTestId("p51-eat"));
    await screen.findByTestId("p51-toast");
    await waitFor(() => expect(screen.queryByTestId("p51-toast")).toBeNull(), { timeout: 4000 });
  }, 8000);

  it("macros ≈ pelos itens da tabela e o aviso TACO; opção sem itens com valor mostra traço (nunca 0 g)", async () => {
    renderAt("/plan/refeicao/m-cafe");
    const macros = await screen.findByTestId("p51-macros");
    expect(macros).toHaveTextContent("≈ 39 g");
    expect(macros).toHaveTextContent("estimado pela tabela TACO · o plano traz só kcal");
    fireEvent.click(screen.getByRole("radio", { name: /B2/ }));
    await waitFor(() => expect(screen.getByTestId("p51-macros")).not.toHaveTextContent("≈ 39 g"));
    expect(screen.getByTestId("p51-macros")).toHaveTextContent("—");
    expect(screen.getByTestId("p51-macros")).not.toHaveTextContent("TACO");
  });

  it("tem seta de voltar e nenhum X", async () => {
    renderAt("/plan/refeicao/m-lanche");
    await screen.findByTestId("p51-meal-screen");
    expect(screen.getByRole("button", { name: "Voltar" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Fechar" })).toBeNull();
  });
});

describe("Tela 3 · Comi outra opção", () => {
  const open = async () => {
    renderAt("/plan/refeicao/m-lanche");
    fireEvent.click(await screen.findByText("Comi outra"));
    return screen.findByTestId("p51-outra-sheet");
  };

  it("'Salvar · N kcal' acompanha a porção e a sugestão; Cancelar no topo", async () => {
    const sheet = await open();
    expect(within(sheet).getByRole("button", { name: "Cancelar" })).toBeInTheDocument();
    const save = within(sheet).getByTestId("p51-save");
    expect(save).toHaveTextContent("Salvar · 257 kcal");
    fireEvent.click(within(sheet).getByRole("radio", { name: "½" }));
    expect(save).toHaveTextContent("Salvar · 129 kcal");
    fireEvent.click(within(sheet).getByRole("radio", { name: "1,5×" }));
    expect(save).toHaveTextContent("Salvar · 386 kcal");
    fireEvent.click(within(sheet).getByRole("radio", { name: /L3/ }));
    expect(save).toHaveTextContent("Salvar · 366 kcal");
    fireEvent.click(within(sheet).getByRole("radio", { name: "Pulei" }));
    expect(save).toHaveTextContent("Salvar · Pulei");
  });

  it("salvar sugestão com ½ grava a opção e a porção e volta ao Plano com aviso", async () => {
    const sheet = await open();
    fireEvent.click(within(sheet).getByRole("radio", { name: "½" }));
    fireEvent.click(within(sheet).getByTestId("p51-save"));
    expect(await screen.findByTestId("p51-toast")).toHaveTextContent("Lanche da tarde registrado · L2 · 129 kcal");
    expect(fake.writes.find((w) => w.op === "insert")?.row).toMatchObject({ meal_id: "m-lanche", option_index: 2, portion: 0.5 });
  });

  it("Pulei grava porção 0 e não conta como feita nem soma kcal", async () => {
    const sheet = await open();
    fireEvent.click(within(sheet).getByRole("radio", { name: "Pulei" }));
    fireEvent.click(within(sheet).getByTestId("p51-save"));
    await screen.findByTestId("p51-toast");
    expect(fake.writes.find((w) => w.op === "insert")?.row).toMatchObject({ meal_id: "m-lanche", portion: 0 });
    await waitFor(() => expect(screen.getByTestId("p51-meal-m-lanche")).toHaveAttribute("data-state", "skipped"));
    expect(screen.getByTestId("p51-remaining")).toHaveTextContent("917");
  });

  it("texto: estima, mostra para conferir e só então grava food_entries 'texto' ligado à refeição", async () => {
    fake.onInvoke(async (name, body) => {
      expect(name).toBe("vertexa-food-estimate");
      expect(body).toMatchObject({ action: "estimate", text: "comi um pão de queijo", meal_id: "m-lanche" });
      return { data: { items: [{ name: "Pão de queijo", grams: 50, matched: true, uncertain: false, kcal: 180, protein_g: 4, carb_g: 20, fat_g: 9 }], total: { kcal: 180, protein_g: 4, carb_g: 20, fat_g: 9 }, notice: "" }, error: null };
    });
    const sheet = await open();
    expect(within(sheet).queryByRole("button", { name: /Falar/ })).toBeNull(); // sem Web Speech no jsdom: microfone escondido
    fireEvent.change(within(sheet).getByLabelText("O que você comeu"), { target: { value: "comi um pão de queijo" } });
    expect(within(sheet).getByTestId("p51-save")).toHaveTextContent("Estimar e conferir");
    fireEvent.click(within(sheet).getByTestId("p51-save"));
    expect(await within(sheet).findByTestId("p51-review")).toHaveTextContent("Pão de queijo");
    expect(fake.writes.filter((w) => w.table === "food_entries")).toHaveLength(0); // nada gravado antes de conferir
    expect(within(sheet).getByTestId("p51-save")).toHaveTextContent("Salvar · 180 kcal");
    fireEvent.click(within(sheet).getByTestId("p51-save"));
    expect(await screen.findByTestId("p51-toast")).toHaveTextContent("Lanche da tarde registrado · texto · 180 kcal");
    expect(fake.writes.find((w) => w.table === "food_entries")?.row).toMatchObject({ source: "texto", meal_id: "m-lanche", kcal: 180, meal_slot: "lanche_tarde" });
  });
});

describe("Tela 6 · Meu diário", () => {
  it("seta de voltar (sem X), semana, média, origem de cada registro e pendente que abre o Registrar", async () => {
    renderAt("/plan/diario");
    const diary = await screen.findByTestId("p51-diary");
    expect(within(diary).getByRole("button", { name: "Voltar" })).toBeInTheDocument();
    expect(within(diary).queryByRole("button", { name: "Fechar" })).toBeNull();
    expect(within(diary).getByTestId("p51-avg")).toHaveTextContent("1.023");
    expect(within(diary).getByText(/Meta 1\.940 kcal/i)).toBeInTheDocument();
    expect(within(diary).getByTestId("p51-plan-total")).toHaveTextContent(/^Total do plano/); // soma das refeições, nunca a meta
    expect(within(diary).getByTestId("p51-bar-2026-12-17")).toHaveAccessibleName("Quinta: 1.023 kcal"); // o mesmo consumido da Tela 1
    expect(within(diary).getAllByTestId("p51-origin").map((e) => e.textContent)).toEqual(["B1 · do plano · 07:10", "A1 · do plano · 12:40"]);
    fireEvent.click(within(diary).getAllByTestId("p51-diary-pending")[0]);
    expect(await screen.findByTestId("p51-register-sheet")).toBeInTheDocument();
  });
});

describe("Tela 7 · Planejar meu dia", () => {
  it("troca opções, mostra total e diferença para o plano e NÃO grava nada no banco", async () => {
    renderAt("/plan/planejar");
    await screen.findByTestId("p51-planner-screen");
    expect(screen.getByText("Simulação · nada é registrado")).toBeInTheDocument();
    expect(screen.getByTestId("p51-sim-total")).toHaveTextContent("1.965");
    expect(screen.getByTestId("p51-sim-diff")).toHaveTextContent("25 kcal acima da meta");
    fireEvent.click(screen.getByRole("radio", { name: /B2/ }));
    expect(screen.getByTestId("p51-sim-total")).toHaveTextContent("1.887");
    expect(screen.getByTestId("p51-sim-diff")).toHaveTextContent("53 kcal abaixo da meta");
    fireEvent.click(screen.getByTestId("p51-use-options"));
    // volta ao Plano com o Café sugerido na opção 2, guardada no aparelho (por paciente e por dia)
    expect(await screen.findByTestId("p51-meal-m-cafe")).toHaveTextContent("B1"); // já registrado hoje como B1: o registro vale mais que a sugestão
    expect(JSON.parse(localStorage.getItem(`vtx:plan51:opcoes:pat1:${TODAY}`) ?? "{}")).toMatchObject({ "m-cafe": 2 });
    expect(fake.writes).toEqual([]); // zero insert/update/delete/upsert
  });

  it("a opção sugerida aparece na lista de hoje (refeição ainda não registrada)", async () => {
    localStorage.setItem(`vtx:plan51:opcoes:pat1:${TODAY}`, JSON.stringify({ "m-jantar": 3 }));
    renderAt();
    const jantar = await screen.findByTestId("p51-meal-m-jantar");
    await waitFor(() => expect(jantar).toHaveTextContent("20:00 · J3"));
    expect(jantar).toHaveTextContent("556");
  });
});
