import { useQuery } from "@tanstack/react-query";
import { getMyWeekPoints } from "@/lib/api";
import { localDateKey } from "@/lib/pendingLogic";

/** Uma leitura só para o card e para o recado da Início; a chave muda com o dia. */
export const useWeekPoints = () => useQuery({ queryKey: ["weekPoints", localDateKey(new Date())], queryFn: getMyWeekPoints });
