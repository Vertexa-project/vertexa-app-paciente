import { useQuery } from "@tanstack/react-query";
import { getCordada, getMyCordadas, listInvitablePatients } from "@/lib/api";

export const CORDADAS_KEY = ["expeditions", "cordadas"] as const;
export const cordadaKey = (id: string | undefined) => ["expeditions", "cordada", id] as const;

export function useMyCordadas() {
  return useQuery({ queryKey: CORDADAS_KEY, queryFn: () => getMyCordadas(), staleTime: 15_000, retry: 1, retryDelay: 250 });
}
export function useCordada(id: string | undefined) {
  return useQuery({ queryKey: cordadaKey(id), queryFn: () => getCordada(id as string), enabled: !!id, staleTime: 0, retry: 1, retryDelay: 250 });
}
export function useInvitable(cordadaId: string, search: string, enabled: boolean) {
  return useQuery({ queryKey: ["expeditions", "invitable", cordadaId, search], queryFn: () => listInvitablePatients(cordadaId, search), enabled, staleTime: 0, retry: 0 });
}
