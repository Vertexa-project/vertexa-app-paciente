import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getMyMobilityWeek, listMobilityExercises, logMobilitySession } from "@/lib/api";
import type { LogMobilityInput } from "@/lib/api";
import { MUSCLE_MAP_ROOT, TRAINING_WEEK_ROOT } from "@/hooks/useTrainingWeek";

export const MOBILITY_WEEK_KEY = ["mobility", "week"] as const;

/** Semana atual de mobilidade (feito/meta). A leitura falhar não derruba o treino. */
export function useMyMobilityWeek() {
  return useQuery({ queryKey: MOBILITY_WEEK_KEY, queryFn: () => getMyMobilityWeek(), staleTime: 30_000, retry: 1 });
}

/** Exercícios da biblioteca que valem para mobilidade; o catálogo muda pouco. */
export function useMobilityExercises() {
  return useQuery({ queryKey: ["mobility", "exercises"], queryFn: () => listMobilityExercises(), staleTime: 60 * 60 * 1000, retry: 1 });
}

export function useLogMobility() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (i: LogMobilityInput) => logMobilitySession(i),
    onSuccess: (r) => {
      qc.setQueryData(MOBILITY_WEEK_KEY, r.week);
      void qc.invalidateQueries({ queryKey: TRAINING_WEEK_ROOT }); // a semana de treinamento também conta a mobilidade
      void qc.invalidateQueries({ queryKey: MUSCLE_MAP_ROOT }); // e o mapa muscular separa a mobilidade por região
    },
  });
}
