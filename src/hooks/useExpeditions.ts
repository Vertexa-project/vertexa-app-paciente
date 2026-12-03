import { useQuery } from "@tanstack/react-query";
import { getCollectiveGoal, getExpeditionsHub, getExpeditionToday } from "@/lib/api";

export const EXPEDITIONS_HUB_KEY = ["expeditions", "hub"] as const;

/** Hub das Expedições. Em cache por 60 s: o cartão da Hoje/Jornada já aquece a tela, que abre sem esperar a rede. */
export function useExpeditionsHub() {
  return useQuery({ queryKey: EXPEDITIONS_HUB_KEY, queryFn: () => getExpeditionsHub(), staleTime: 60_000, retry: 1, retryDelay: 250 });
}

export function useExpeditionToday(expeditionId: string | undefined) {
  return useQuery({ queryKey: ["expeditions", "today", expeditionId], queryFn: () => getExpeditionToday(expeditionId as string), enabled: !!expeditionId, staleTime: 0, retry: 1, retryDelay: 250 });
}

/** Meta coletiva do mês da clínica (Cume Coletivo). Falha silenciosa: sem ela o Explorar só não mostra o cartão. */
export function useCollectiveGoal(enabled: boolean) {
  return useQuery({ queryKey: ["expeditions", "collective"], queryFn: () => getCollectiveGoal(), enabled, staleTime: 60_000, retry: 0 });
}
