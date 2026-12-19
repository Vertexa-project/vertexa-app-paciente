import { useCallback, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getMyPatientId } from "@/lib/api/patient";
import { registerMealOption, toggleMealDone } from "@/lib/api/meals";
import { getFoodEntriesRange, getMealLogsRange, getMyPlan51 } from "@/lib/api/plan51";
import { localDateKey } from "@/lib/pendingLogic";
import { tracker } from "@/lib/eventTracker";
import { consumed, dayTotal, macroGoals, remainingOf, type Chosen } from "@/lib/plan51/dayTotals";
import { loadSuggested, saveSuggested } from "@/lib/plan51/suggested";
import type { EntryRow, LogRow } from "@/lib/plan51/types";

export const PLAN51_KEY = ["plan51"] as const;

/** Plano + registros de hoje + opção sugerida (aparelho) e as contas do dia. Uma fonte só para Plano, refeição e Planejar. */
export function useDay() {
  const todayKey = localDateKey(new Date());
  const plan = useQuery({ queryKey: [...PLAN51_KEY, "plan"], queryFn: getMyPlan51 });
  const hasPlan = !!plan.data;
  const logsQ = useQuery({ queryKey: [...PLAN51_KEY, "logs", todayKey], queryFn: () => getMealLogsRange(todayKey, todayKey), enabled: hasPlan });
  const entriesQ = useQuery({ queryKey: [...PLAN51_KEY, "entries", todayKey], queryFn: () => getFoodEntriesRange(todayKey, todayKey), enabled: hasPlan });
  const patient = useQuery({ queryKey: [...PLAN51_KEY, "patient"], queryFn: getMyPatientId, staleTime: Infinity });
  const patientId = patient.data ?? null;

  const [chosen, setChosenState] = useState<Chosen>({});
  useEffect(() => { if (patientId) setChosenState(loadSuggested(patientId, todayKey)); }, [patientId, todayKey]);
  const setChosen = useCallback((next: Chosen) => {
    setChosenState(next);
    if (patientId) saveSuggested(patientId, todayKey, next);
  }, [patientId, todayKey]);

  const logs: LogRow[] = logsQ.data ?? [];
  const entries: EntryRow[] = entriesQ.data ?? [];
  const p = plan.data ?? null;
  const total = p ? dayTotal(p, chosen) : null;
  const eaten = p ? consumed(p, logs, entries) : null;
  // Sem os registros de hoje, o card mostraria 0 consumido como se fosse real: espera também por eles.
  return {
    plan: p, isPending: plan.isPending || (hasPlan && (logsQ.isPending || entriesQ.isPending)), isError: plan.isError, refetch: plan.refetch, todayKey,
    logs, entries, chosen, setChosen,
    total, eaten, goals: p ? macroGoals(p, chosen) : null,
    rem: total && eaten ? remainingOf(total.kcal, eaten.kcal) : null,
  };
}

/** Gravações do plano: Comi esta / Comi outra (com porção) e Desfazer (apaga a linha de hoje; o servidor guarda cópia). */
export function useMealWrites() {
  const qc = useQueryClient();
  // Espera os registros de hoje voltarem antes de seguir: o Plano já abre com o total novo junto do aviso.
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["mealAdherenceToday"] });
    void qc.invalidateQueries({ queryKey: ["mealsDoneToday"] });
    return Promise.all([
      qc.invalidateQueries({ queryKey: [...PLAN51_KEY, "logs"] }),
      qc.invalidateQueries({ queryKey: [...PLAN51_KEY, "entries"] }),
    ]).then(() => undefined);
  };
  const register = useMutation({
    mutationFn: registerMealOption,
    onSuccess: (_d, v) => { if ((v.portion ?? 1) > 0) tracker.track("meal_logged", { meal_id: v.mealId }); return refresh(); },
  });
  const undo = useMutation({
    mutationFn: (mealId: string) => toggleMealDone({ mealId, on: false }),
    onSuccess: refresh,
  });
  return { register, undo, refresh };
}
