import { describe, expect, it, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";

const api = vi.hoisted(() => ({ estimateFood: vi.fn(), uploadFoodPhoto: vi.fn(), saveFoodEntry: vi.fn(), removeFoodPhoto: vi.fn() }));
vi.mock("@/lib/api/foodLog", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api/foodLog")>("@/lib/api/foodLog");
  return { ...actual, ...api };
});

import FoodLogSheet from "./FoodLogSheet";
import { FoodLogError } from "@/lib/api/foodLog";

const wrap = (ui: ReactNode) => <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>{ui}</QueryClientProvider>;
const estimate = () => ({
  mode: "demo", used: 1, limit: 30, notice: "Estimativa de exemplo: ainda não estamos usando a inteligência artificial.",
  items: [
    { name: "Pizza de calabresa", quantity_text: "2 fatias", kcal: 594, protein_g: 24.2, carb_g: 61.6, fat_g: 26.4, uncertain: false },
    { name: "Refrigerante de cola", quantity_text: "1 lata", kcal: 147, protein_g: 0, carb_g: 37.1, fat_g: 0, uncertain: false },
  ],
  total: { kcal: 741, protein_g: 24.2, carb_g: 98.7, fat_g: 26.4 },
});
const props = () => ({ open: true, onOpenChange: vi.fn(), meals: [], onToggleMeal: vi.fn(), onOpenOptions: vi.fn(), onSaved: vi.fn() });

beforeEach(() => { Object.values(api).forEach((f) => f.mockReset()); URL.createObjectURL = vi.fn(() => "blob:x"); URL.revokeObjectURL = vi.fn(); });

describe("FoodLogSheet — Registrar o que comi", () => {
  it("escreve, estima, confere, edita um valor e salva com a soma e a origem 'exemplo'", async () => {
    api.estimateFood.mockResolvedValue(estimate());
    api.saveFoodEntry.mockResolvedValue(undefined);
    const p = props();
    render(wrap(<FoodLogSheet {...p} />));
    expect(screen.getByTestId("food-estimate")).toBeDisabled();
    fireEvent.change(screen.getByTestId("food-text"), { target: { value: "2 fatias de pizza de calabresa e 1 lata de coca" } });
    fireEvent.click(screen.getByRole("radio", { name: "Jantar" }));
    fireEvent.click(screen.getByTestId("food-estimate"));
    await screen.findByTestId("food-items");
    expect(api.estimateFood).toHaveBeenCalledWith({ text: "2 fatias de pizza de calabresa e 1 lata de coca", photoPath: null });
    expect(screen.getByTestId("food-notice")).toHaveTextContent("Estimativa de exemplo");
    expect(screen.getAllByTestId("food-item")).toHaveLength(2);
    expect(screen.getByTestId("food-total")).toHaveTextContent("≈ 741 kcal");
    // o paciente corrige as calorias da pizza (usando vírgula) e o total acompanha
    const kcalInputs = screen.getAllByLabelText("Calorias (kcal)");
    fireEvent.change(kcalInputs[0], { target: { value: "500,5" } });
    expect(screen.getByTestId("food-total")).toHaveTextContent("≈ 648 kcal");
    fireEvent.click(screen.getByTestId("food-save"));
    await waitFor(() => expect(api.saveFoodEntry).toHaveBeenCalledTimes(1));
    const saved = api.saveFoodEntry.mock.calls[0][0];
    expect(saved).toMatchObject({ meal_slot: "jantar", note: "2 fatias de pizza de calabresa e 1 lata de coca", photo_path: null, source: "estimativa_exemplo", total: { kcal: 647.5 } });
    expect(saved.items[0]).toMatchObject({ name: "Pizza de calabresa", kcal: 500.5 });
    expect(saved.id).toBeUndefined();
    await waitFor(() => expect(p.onSaved).toHaveBeenCalled());
    expect(p.onOpenChange).toHaveBeenCalledWith(false);
  });

  it("com foto: sobe antes de estimar e manda o caminho; se desistir, a foto sobrada é apagada", async () => {
    api.uploadFoodPhoto.mockResolvedValue("pac/foto.jpg");
    api.estimateFood.mockResolvedValue({ ...estimate(), mode: "openai", notice: "Estimativa feita por inteligência artificial." });
    const p = props();
    render(wrap(<FoodLogSheet {...p} />));
    const file = new File([new Uint8Array(10)], "prato.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByTestId("food-photo-input"), { target: { files: [file] } });
    expect(await screen.findByAltText("Foto do prato escolhida")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("food-estimate"));
    await screen.findByTestId("food-items");
    expect(api.uploadFoodPhoto).toHaveBeenCalledWith(file);
    expect(api.estimateFood).toHaveBeenCalledWith({ text: "", photoPath: "pac/foto.jpg" });
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(api.removeFoodPhoto).toHaveBeenCalledWith("pac/foto.jpg");
    expect(p.onOpenChange).toHaveBeenCalledWith(false);
  });

  it("número inválido bloqueia o salvar e diz onde está o erro", async () => {
    api.estimateFood.mockResolvedValue(estimate());
    render(wrap(<FoodLogSheet {...props()} />));
    fireEvent.change(screen.getByTestId("food-text"), { target: { value: "pizza" } });
    fireEvent.click(screen.getByTestId("food-estimate"));
    await screen.findByTestId("food-items");
    fireEvent.change(screen.getAllByLabelText("Calorias (kcal)")[1], { target: { value: "abc" } });
    fireEvent.click(screen.getByTestId("food-save"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Confira os números de “Refrigerante de cola”");
    expect(api.saveFoodEntry).not.toHaveBeenCalled();
  });

  it("corrigir o campo tira o aviso do salvar anterior (D190)", async () => {
    api.estimateFood.mockResolvedValue(estimate());
    render(wrap(<FoodLogSheet {...props()} />));
    fireEvent.change(screen.getByTestId("food-text"), { target: { value: "pizza" } });
    fireEvent.click(screen.getByTestId("food-estimate"));
    await screen.findByTestId("food-items");
    fireEvent.change(screen.getAllByLabelText("Calorias (kcal)")[0], { target: { value: "594500" } });
    fireEvent.click(screen.getByTestId("food-save"));
    expect(await screen.findByRole("alert")).toHaveTextContent("parece alto demais");
    fireEvent.change(screen.getAllByLabelText("Calorias (kcal)")[0], { target: { value: "500" } });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("limite diário: mostra o aviso e deixa preencher na mão", async () => {
    api.estimateFood.mockRejectedValue(new FoodLogError("Você chegou ao limite de estimativas de hoje. Preencha os valores você mesmo ou tente amanhã.", "limit"));
    render(wrap(<FoodLogSheet {...props()} />));
    fireEvent.change(screen.getByTestId("food-text"), { target: { value: "bolo" } });
    fireEvent.click(screen.getByTestId("food-estimate"));
    expect(await screen.findByRole("alert")).toHaveTextContent("limite de estimativas de hoje");
    fireEvent.click(screen.getByTestId("food-manual"));
    expect(screen.getAllByTestId("food-item")).toHaveLength(1);
    expect(screen.queryByTestId("food-notice")).toBeNull();
  });

  it("aba 'Comi o do plano' marca a refeição do plano e abre as outras opções", () => {
    const p = { ...props(), meals: [{ id: "m1", name: "Café da manhã", time: "07:00", done: false }, { id: "m2", name: "Almoço", time: "12:00", done: true }] };
    render(wrap(<FoodLogSheet {...p} />));
    fireEvent.click(screen.getByRole("tab", { name: "Comi o do plano" }));
    fireEvent.click(screen.getByRole("button", { name: "Comi esta refeição" }));
    expect(p.onToggleMeal).toHaveBeenCalledWith("m1", true);
    fireEvent.click(screen.getByRole("button", { name: "✓ Comi (desmarcar)" }));
    expect(p.onToggleMeal).toHaveBeenCalledWith("m2", false);
    fireEvent.click(screen.getAllByRole("button", { name: "Comi outra opção" })[0]);
    expect(p.onOpenOptions).toHaveBeenCalledWith("m1");
  });

  it("corrigir um registro: abre direto na conferência com os valores e salva no mesmo id", async () => {
    api.saveFoodEntry.mockResolvedValue(undefined);
    const entry = { id: "e1", eaten_on: "2026-12-09", meal_slot: "jantar" as const, eaten_time: "20:30:00", note: "pizza", photo_path: "pac/a.jpg", items: [{ name: "Pizza", quantity_text: "2 fatias", kcal: 600, protein_g: 20, carb_g: 70, fat_g: 24 }], kcal: 600, protein_g: 20, carb_g: 70, fat_g: 24, source: "ia" as const, created_at: "" };
    const p = { ...props(), entry };
    render(wrap(<FoodLogSheet {...p} />));
    expect(screen.getByText("Corrigir registro")).toBeInTheDocument();
    expect(screen.queryByRole("tab")).toBeNull();
    fireEvent.change(screen.getByLabelText("Quantidade do alimento 1"), { target: { value: "1 fatia" } });
    fireEvent.change(screen.getByLabelText("Calorias (kcal)"), { target: { value: "300" } });
    fireEvent.click(screen.getByTestId("food-save"));
    await waitFor(() => expect(api.saveFoodEntry).toHaveBeenCalled());
    expect(api.saveFoodEntry.mock.calls[0][0]).toMatchObject({ id: "e1", eaten_on: "2026-12-09", photo_path: "pac/a.jpg", source: "ia", total: { kcal: 300 } });
    // fechar sem salvar um registro que já tinha foto NÃO apaga a foto
    expect(api.removeFoodPhoto).not.toHaveBeenCalled();
  });
});
