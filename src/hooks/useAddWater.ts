import { useMutation, useQueryClient } from "@tanstack/react-query";
import { logHydration } from "@/lib/api";

/** Registra um incremento de água com atualização otimista da soma do dia (mesma chave ["hydrationToday"] da Home e de Hábitos). */
export function useAddWater() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (liters: number) => logHydration({ liters }),
    onMutate: async (liters: number) => {
      await qc.cancelQueries({ queryKey: ["hydrationToday"] });
      const prev = qc.getQueryData<number>(["hydrationToday"]) ?? 0;
      qc.setQueryData(["hydrationToday"], Math.round((prev + liters) * 100) / 100);
      return { prev };
    },
    onError: (_e, _v, ctx) => { if (ctx) qc.setQueryData(["hydrationToday"], ctx.prev); },
    onSettled: () => { qc.invalidateQueries({ queryKey: ["hydrationToday"] }); },
  });
}
