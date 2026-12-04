import { useQuery } from "@tanstack/react-query";
import { getMyMuscleMap, getMyTrainingWeek } from "@/lib/api";
import type { MusclePeriod } from "@/lib/muscleVolume";

export const TRAINING_WEEK_ROOT = ["training", "week"] as const;

/** Uma semana de treinamento (null = a atual). Navegar troca só a chave; a leitura falhar não derruba o treino. */
export function useMyTrainingWeek(weekStart: string | null) {
  return useQuery({ queryKey: [...TRAINING_WEEK_ROOT, weekStart ?? "atual"], queryFn: () => getMyTrainingWeek(weekStart), staleTime: 10_000, retry: 1 });
}

export const MUSCLE_MAP_ROOT = ["training", "muscle-map"] as const;

/** Um período do mapa muscular (Músculos trabalhados). Trocar o período só troca a chave; falhar não derruba o treino. */
export function useMyMuscleMap(period: MusclePeriod) {
  return useQuery({ queryKey: [...MUSCLE_MAP_ROOT, period], queryFn: () => getMyMuscleMap(period), staleTime: 10_000, retry: 1 });
}
