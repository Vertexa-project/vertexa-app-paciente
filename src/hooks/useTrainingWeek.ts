import { useQuery } from "@tanstack/react-query";
import { getMyTrainingWeek } from "@/lib/api";

export const TRAINING_WEEK_ROOT = ["training", "week"] as const;

/** Uma semana de treinamento (null = a atual). Navegar troca só a chave; a leitura falhar não derruba o treino. */
export function useMyTrainingWeek(weekStart: string | null) {
  return useQuery({ queryKey: [...TRAINING_WEEK_ROOT, weekStart ?? "atual"], queryFn: () => getMyTrainingWeek(weekStart), staleTime: 10_000, retry: 1 });
}
