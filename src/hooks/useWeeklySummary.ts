import { useQuery } from "@tanstack/react-query";
import { getActivitySessionsSince, getWorkoutCompletionsSince, getMyWorkoutPlan } from "@/lib/api";
import { localDateKey } from "@/lib/pendingLogic";
import { buildWeeklySummary, weekStart, type WeeklySummary } from "@/lib/weeklySummary";

/** Kcal estimadas da semana atual (segunda→domingo) com a semana anterior de base. Só leitura. */
export function useWeeklySummary(): { summary: WeeklySummary | null; isLoading: boolean; isError: boolean; refetch: () => void } {
  const today = new Date();
  const start = weekStart(today);
  const prevStart = new Date(start.getFullYear(), start.getMonth(), start.getDate() - 7);
  const key = localDateKey(today);

  const sessions = useQuery({ queryKey: ["weekly", "sessions", key], queryFn: () => getActivitySessionsSince(prevStart) });
  const done = useQuery({ queryKey: ["weekly", "workouts", key], queryFn: () => getWorkoutCompletionsSince(prevStart) });
  const plan = useQuery({ queryKey: ["workoutPlan"], queryFn: getMyWorkoutPlan });

  const queries = [sessions, done, plan];
  const isLoading = queries.some((q) => q.isPending);
  const isError = queries.some((q) => q.isError);
  if (isLoading || isError) return { summary: null, isLoading, isError, refetch: () => queries.forEach((q) => void q.refetch()) };

  const kcalByWorkout = new Map((plan.data ?? []).map((w) => [w.id, w.estimatedCalories]));
  const summary = buildWeeklySummary({
    today,
    workouts: (done.data ?? []).map((w) => ({ day: localDateKey(new Date(w.created_at)), kcal: w.workoutId ? kcalByWorkout.get(w.workoutId) ?? 0 : 0 })),
    sessions: (sessions.data ?? []).map((s) => ({ day: localDateKey(new Date(s.performed_at)), kcal: s.calories ?? 0 })),
  });
  return { summary, isLoading: false, isError: false, refetch: () => undefined };
}
