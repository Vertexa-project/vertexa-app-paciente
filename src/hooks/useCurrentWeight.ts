import { useQuery } from "@tanstack/react-query";
import { getCurrentWeight } from "@/lib/api/engine";

/** Peso atual do paciente: o mesmo do painel e dos PDFs. A chave começa em "recentWeights" para atualizar junto com o registro de peso. */
export function useCurrentWeight() {
  return useQuery({ queryKey: ["recentWeights", "current"], queryFn: getCurrentWeight });
}
