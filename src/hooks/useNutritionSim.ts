import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getMyNutritionSimulation } from "@/lib/api";
import type { SimSelection } from "@/lib/nutritionSim";

/** Trocar a opção só troca a chave; a tela mantém o resultado anterior até o novo chegar. Só roda com a folha aberta. */
export function useMyNutritionSimulation(selection: SimSelection, enabled: boolean) {
  return useQuery({ queryKey: ["nutritionSim", selection], queryFn: () => getMyNutritionSimulation(selection), enabled, placeholderData: keepPreviousData, staleTime: 15_000, retry: 1 });
}
