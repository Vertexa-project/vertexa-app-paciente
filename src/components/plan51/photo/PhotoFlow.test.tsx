import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

const h = vi.hoisted(() => ({
  invoke: vi.fn(),
  upload: vi.fn(), remove: vi.fn(), save: vi.fn(), plan: vi.fn(),
}));
vi.mock("@/lib/supabase", () => ({ supabase: { functions: { invoke: h.invoke } } }));
vi.mock("@/lib/api/plan", () => ({ getMyNutritionPlan: h.plan }));
vi.mock("@/lib/api/foodLog", () => ({ uploadFoodPhoto: h.upload, removeFoodPhoto: h.remove }));
vi.mock("@/lib/api/patient", () => ({ getMyPatientId: vi.fn(async () => "pat") }));
vi.mock("@/lib/plan51/photo/compress", async (orig) => ({ ...(await orig<typeof import("@/lib/plan51/photo/compress")>()), compressFile: vi.fn(async (f: File) => f) }));
vi.mock("@/lib/plan51/photo/api", async (orig) => ({ ...(await orig<typeof import("@/lib/plan51/photo/api")>()), savePhotoEntry: h.save }));

import PhotoFlow from "./PhotoFlow";

const estimateOk = {
  mode: "openai", dish: "Arroz, feijão e frango", used: 1, limit: 8, notice: "",
  closest_option: { meal_id: "m2", option_index: 2, code: "A2", name: "Frango", kcal: 567 },
  items: [
    { name: "Arroz branco", grams: 120, confidence: 0.9, uncertain: false, food_id: "a", kcal_100g: 130, protein_100g: 2.5, carb_100g: 28, fat_100g: 0.2, matched: true },
    { name: "Frango grelhado", grams: 120, confidence: 0.9, uncertain: false, food_id: "b", kcal_100g: 165, protein_100g: 31, carb_100g: 0, fat_100g: 3.6, matched: true },
    { name: "Tempero estranho", grams: 30, confidence: 0.2, uncertain: true, food_id: null, kcal_100g: 0, protein_100g: 0, carb_100g: 0, fat_100g: 0, matched: false },
  ],
};

function Landing() { const l = useLocation(); return <div data-testid="plan-landing">{JSON.stringify(l.state)}</div>; }
const mount = () => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={["/plano/foto"]}><Routes><Route path="/plano/foto" element={<PhotoFlow />} /><Route path="/plan" element={<Landing />} /></Routes></MemoryRouter>
  </QueryClientProvider>,
);
const shoot = async () => {
  const input = await screen.findByTestId("photo-input-gallery");
  fireEvent.change(input, { target: { files: [new File(["x"], "p.jpg", { type: "image/jpeg" })] } });
};

beforeEach(() => {
  Object.values(h).forEach((f) => f.mockReset());
  URL.createObjectURL = vi.fn(() => "blob:x"); URL.revokeObjectURL = vi.fn();
  h.upload.mockResolvedValue("pat/foto.jpg"); h.save.mockResolvedValue(undefined); h.remove.mockResolvedValue(undefined);
  h.plan.mockResolvedValue({ title: "P", status: "ativo", meals: [{ id: "m2", name: "Almoço", time: "12:30", items: [], calories: 567, done: false, options: [] }] });
  h.invoke.mockImplementation(async (name: string) => (name === "vertexa-food-estimate" ? { data: estimateOk, error: null } : { data: { foods: [{ id: "f", name: "Molho de tomate", kcal_100g: 30, protein_100g: 1, carb_100g: 6, fat_100g: 0.3, household_default: null }] }, error: null }));
});

describe("Foto do prato", () => {
  it("scanner mostra o chip da refeição e só o X fecha", async () => {
    mount();
    expect(await screen.findByTestId("photo-scanner")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("photo-meal-chip")).toHaveTextContent("Para: Almoço · 12:30 trocar"));
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    await waitFor(() => expect(screen.getByTestId("plan-landing")).toBeInTheDocument());
  });

  it("− e + recalculam na hora e não chamam nenhuma função", async () => {
    mount(); await shoot(); await screen.findByTestId("photo-result");
    const calls = h.invoke.mock.calls.length;
    expect(calls).toBe(1); // só a leitura inicial
    expect(screen.getByTestId("photo-kcal")).toHaveTextContent("≈ 354");
    fireEvent.click(screen.getByRole("button", { name: "Aumentar Arroz branco" }));
    expect(screen.getByTestId("photo-kcal")).toHaveTextContent("≈ 367");
    fireEvent.click(screen.getByRole("button", { name: "Diminuir Frango grelhado" }));
    fireEvent.click(screen.getByRole("button", { name: "Diminuir Frango grelhado" }));
    expect(screen.getByTestId("photo-kcal")).toHaveTextContent("≈ 334");
    expect(h.invoke.mock.calls.length).toBe(calls);
  });

  it("mostra a faixa ±12% do total ajustado e a opção parecida do plano", async () => {
    mount(); await shoot(); await screen.findByTestId("photo-result");
    fireEvent.click(screen.getByRole("button", { name: "Remover" }));
    expect(screen.getByTestId("photo-kcal")).toHaveTextContent("≈ 354");
    expect(screen.getByTestId("photo-band")).toHaveTextContent("FAIXA 312–396");
    expect(screen.getByTestId("photo-closest")).toHaveTextContent("≈ opção A2");
  });

  it("item sem par bloqueia salvar até escolher na lista", async () => {
    mount(); await shoot(); await screen.findByTestId("photo-result");
    expect(screen.getByTestId("photo-save")).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Escolher na lista" }));
    fireEvent.change(screen.getByLabelText("Buscar alimento"), { target: { value: "molho" } });
    fireEvent.click(await screen.findByText("Molho de tomate"));
    expect(screen.getByTestId("photo-save")).toBeEnabled();
    expect(screen.getByTestId("photo-kcal")).toHaveTextContent("≈ 363");
  });

  it("salvar grava com a refeição e volta ao Plano com o aviso", async () => {
    mount(); await shoot(); await screen.findByTestId("photo-result");
    fireEvent.click(screen.getByRole("button", { name: "Remover" }));
    fireEvent.click(screen.getByTestId("photo-save"));
    await waitFor(() => expect(h.save).toHaveBeenCalledTimes(1));
    expect(h.save.mock.calls[0][0]).toMatchObject({ mealSlot: "almoco", mealId: "m2", photoPath: "pat/foto.jpg" });
    await waitFor(() => expect(screen.getByTestId("plan-landing")).toHaveTextContent('{"toast":"Almoço registrado","link":"diario"}'));
    expect(h.remove).not.toHaveBeenCalled();
  });

  it("X pergunta antes de descartar; continuar editando mantém, descartar apaga a foto e nada é salvo", async () => {
    mount(); await shoot(); await screen.findByTestId("photo-result");
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.getByText("Descartar este registro?")).toBeInTheDocument();
    expect(screen.getByText("A leitura da foto vai ser perdida e nada será salvo.")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Continuar editando"));
    expect(screen.queryByText("Descartar este registro?")).toBeNull();
    expect(screen.getByTestId("photo-result")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    fireEvent.click(screen.getByText("Descartar"));
    await waitFor(() => expect(screen.getByTestId("plan-landing")).toBeInTheDocument());
    expect(h.save).not.toHaveBeenCalled();
    expect(h.remove).toHaveBeenCalledWith("pat/foto.jpg");
  });

  it("sem itens reconhecidos mostra a tela de erro; 'Escrever o que comi' volta abrindo Comi outra", async () => {
    h.invoke.mockImplementation(async () => ({ data: { items: [] }, error: null }));
    mount(); await shoot();
    expect(await screen.findByText("Não consegui reconhecer o prato")).toBeInTheDocument();
    expect(screen.getByText("Tirar outra foto")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Escrever o que comi"));
    await waitFor(() => expect(screen.getByTestId("plan-landing")).toHaveTextContent('{"open":"comi-outra"}'));
  });

  it("erro da função (429 daily_limit) mostra o limite do dia", async () => {
    h.invoke.mockImplementation(async () => ({ data: null, error: { context: new Response(JSON.stringify({ error: "daily_limit" }), { status: 429 }) } }));
    mount(); await shoot();
    expect(await screen.findByText("Limite de fotos de hoje")).toBeInTheDocument();
  });

  it("Refazer foto volta à câmera e apaga a foto enviada", async () => {
    mount(); await shoot(); await screen.findByTestId("photo-result");
    fireEvent.click(screen.getByText("Refazer foto"));
    expect(await screen.findByTestId("photo-scanner")).toBeInTheDocument();
    expect(h.remove).toHaveBeenCalledWith("pat/foto.jpg");
  });
});
