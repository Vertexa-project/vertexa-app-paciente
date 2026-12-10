import { describe, expect, it, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";

const api = vi.hoisted(() => ({ getMyFoodDiary: vi.fn(), deleteFoodEntry: vi.fn(), getFoodPhotoUrl: vi.fn() }));
vi.mock("@/lib/api/foodLog", async () => ({ ...(await vi.importActual<typeof import("@/lib/api/foodLog")>("@/lib/api/foodLog")), ...api }));

import FoodDiarySheet from "./FoodDiarySheet";
import { dayKey, dayTitle, lastDays, type FoodDiary } from "@/lib/foodLog";

const today = dayKey(new Date());
const yesterday = lastDays(2)[1];
const diary = (): FoodDiary => ({
  has_plan: true, plan_title: "Plano", notice: "Valores estimados: o plano seguido soma as refeições marcadas como feitas.", from: yesterday, to: today,
  target: { kcal: 2000, protein_g: 120, carb_g: null, fat_g: null },
  days: [
    { day: today, plan: { kcal: 800, protein_g: 8, carb_g: 58, fat_g: 3, meals_done: 2, incomplete_meals: 1, meals: [{ meal_id: "m1", name: "Café da manhã", time: "07:00", option: 1, kcal: 300 }, { meal_id: "m2", name: "Almoço", time: "12:00", option: 2, kcal: 500 }] },
      free: { kcal: 650, protein_g: 24, carb_g: 70, fat_g: 24, count: 1 }, total: { kcal: 1450, protein_g: 32, carb_g: 128, fat_g: 27 },
      entries: [{ id: "e1", meal_slot: "jantar", eaten_time: "20:30:00", note: "pizza", photo_path: "pac/a.jpg", items: [{ name: "Pizza", quantity_text: "2 fatias", kcal: 650, protein_g: 24, carb_g: 70, fat_g: 24 }], kcal: 650, protein_g: 24, carb_g: 70, fat_g: 24, source: "estimativa_exemplo", created_at: "" }] },
    { day: yesterday, plan: { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0, meals_done: 0, incomplete_meals: 0, meals: [] }, free: { kcal: 2300, protein_g: 0, carb_g: 0, fat_g: 0, count: 1 }, total: { kcal: 2300, protein_g: 0, carb_g: 0, fat_g: 0 },
      entries: [{ id: "e0", meal_slot: "almoco", eaten_time: null, note: null, photo_path: null, items: [{ name: "Feijoada", quantity_text: "", kcal: 2300, protein_g: 0, carb_g: 0, fat_g: 0 }], kcal: 2300, protein_g: 0, carb_g: 0, fat_g: 0, source: "manual", created_at: "" }] },
  ],
});
const wrap = (ui: ReactNode) => <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>;
const props = () => ({ open: true, onOpenChange: vi.fn(), onRegister: vi.fn(), onEdit: vi.fn() });

beforeEach(() => { Object.values(api).forEach((f) => f.mockReset()); api.getMyFoodDiary.mockResolvedValue(diary()); api.getFoodPhotoUrl.mockResolvedValue("https://x.test/foto.jpg"); });

describe("FoodDiarySheet — Meu diário", () => {
  it("hoje: soma plano seguido + registros livres contra a meta, e lista o que foi registrado", async () => {
    render(wrap(<FoodDiarySheet {...props()} />));
    await screen.findByTestId("diary-summary");
    expect(screen.getByTestId("diary-day-title")).toHaveTextContent("Hoje");
    expect(screen.getByTestId("diary-total")).toHaveTextContent("≈ 1.450 kcal");
    expect(screen.getByTestId("diary-status")).toHaveTextContent("Ainda cabem ≈ 550 kcal na meta de 2.000 kcal.");
    expect(screen.getByTestId("diary-split")).toHaveTextContent("Plano seguido: ≈ 800 kcal (2 refeições) · Registros livres: ≈ 650 kcal (1)");
    expect(screen.getByText(/12:00 · Almoço \(opção 2\)/)).toBeInTheDocument();
    expect(screen.getByText(/Algumas refeições do plano estão sem valores completos/)).toBeInTheDocument();
    expect(screen.getByText("Estimativa de exemplo")).toBeInTheDocument();
    expect(await screen.findByAltText("Foto do prato")).toHaveAttribute("src", "https://x.test/foto.jpg");
    expect(api.getMyFoodDiary).toHaveBeenCalledTimes(1);
  });

  it("dia anterior: escolhe pelo seletor e vê o total daquele dia", async () => {
    render(wrap(<FoodDiarySheet {...props()} />));
    await screen.findByTestId("diary-summary");
    fireEvent.click(screen.getByRole("button", { name: "Ontem" }));
    expect(screen.getByTestId("diary-day-title")).toHaveTextContent("Ontem");
    expect(screen.getByTestId("diary-total")).toHaveTextContent("≈ 2.300 kcal");
    expect(screen.getByTestId("diary-status")).toHaveTextContent("Passou ≈ 300 kcal da meta de 2.000 kcal.");
    expect(screen.getByText("Feijoada")).toBeInTheDocument();
  });

  it("dia sem nada: diz que não há registro, sem número inventado", async () => {
    render(wrap(<FoodDiarySheet {...props()} />));
    await screen.findByTestId("diary-summary");
    fireEvent.click(screen.getByRole("button", { name: dayTitle(lastDays(14)[5]) }));
    expect(screen.getByTestId("diary-empty")).toHaveTextContent("Nada registrado neste dia ainda.");
    expect(screen.getByTestId("diary-total")).toHaveTextContent("≈ 0 kcal");
  });

  it("excluir pede confirmação: 'Manter' não apaga; 'Excluir' apaga e recarrega", async () => {
    api.deleteFoodEntry.mockResolvedValue(undefined);
    render(wrap(<FoodDiarySheet {...props()} />));
    await screen.findByTestId("diary-summary");
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    expect(await screen.findByText("Excluir este registro?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Manter" }));
    expect(api.deleteFoodEntry).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Excluir" }));
    await waitFor(() => expect(api.deleteFoodEntry).toHaveBeenCalledTimes(1));
    expect(api.deleteFoodEntry.mock.calls[0][0]).toMatchObject({ id: "e1", photo_path: "pac/a.jpg" });
    await waitFor(() => expect(api.getMyFoodDiary).toHaveBeenCalledTimes(2));
  });

  it("editar e registrar chamam a folha de registro com o dia certo", async () => {
    const p = props();
    render(wrap(<FoodDiarySheet {...p} />));
    await screen.findByTestId("diary-summary");
    fireEvent.click(screen.getByRole("button", { name: "Editar" }));
    expect(p.onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: "e1" }), today);
    fireEvent.click(screen.getByTestId("diary-register"));
    expect(p.onRegister).toHaveBeenCalledWith(today);
  });

  it("erro ao carregar oferece tentar de novo", async () => {
    api.getMyFoodDiary.mockRejectedValueOnce(new Error("x")).mockRejectedValueOnce(new Error("x")).mockResolvedValue(diary()); // a tela tenta 1 vez sozinha antes de mostrar o erro
    render(wrap(<FoodDiarySheet {...props()} />));
    fireEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }, { timeout: 5000 }));
    await screen.findByTestId("diary-summary");
  });
});
