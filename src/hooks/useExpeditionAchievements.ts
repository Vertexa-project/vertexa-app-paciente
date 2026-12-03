import { useQuery } from "@tanstack/react-query";
import { getMyAchievements } from "@/lib/api";

export const EXP_ACHIEVEMENTS_KEY = ["expeditions", "achievements"] as const;

/** Conquistas do paciente (selos e medalhas já concedidos pelo servidor + visto_em). */
export function useExpeditionAchievements(enabled = true) {
  return useQuery({ queryKey: EXP_ACHIEVEMENTS_KEY, queryFn: () => getMyAchievements(), enabled, staleTime: 30_000, retry: 1, retryDelay: 250 });
}
