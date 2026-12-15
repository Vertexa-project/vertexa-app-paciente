// Progresso do treino em execução (Quadro #2574): "Já fiz este exercício" e ir direto a um
// exercício pela lista. Funções puras; a tela só liga os botões a elas.
import type { Workout } from "@/data/workoutData";

export type CompletedSets = Record<string, boolean[]>;

/** Exercício com todas as séries marcadas (exercício sem série não conta como feito). */
export function isExerciseDone(completed: CompletedSets, exerciseId: string, setCount: number): boolean {
  if (setCount <= 0) return false;
  const arr = completed[exerciseId] ?? [];
  for (let i = 0; i < setCount; i++) if (arr[i] !== true) return false;
  return true;
}

/** Marca como feitas todas as séries que faltam do exercício; as outras ficam como estão. */
export function markExerciseDone(completed: CompletedSets, exerciseId: string, setCount: number): CompletedSets {
  return { ...completed, [exerciseId]: Array.from({ length: setCount }, () => true) };
}

/** Primeira série ainda não feita do exercício (0 se todas feitas ou nenhuma marcada). */
export function firstPendingSet(completed: CompletedSets, exerciseId: string, setCount: number): number {
  const arr = completed[exerciseId] ?? [];
  for (let i = 0; i < setCount; i++) if (arr[i] !== true) return i;
  return 0;
}

/** Destino ao tocar um exercício na lista: ele, na primeira série não feita (`counts` = séries por exercício com as extras). */
export function jumpTarget(workout: Workout, completed: CompletedSets, index: number, counts: Record<string, number> = {}): { exerciseIndex: number; setIndex: number } {
  const exerciseIndex = Math.min(Math.max(0, Math.trunc(index) || 0), workout.exercises.length - 1);
  const ex = workout.exercises[exerciseIndex];
  return { exerciseIndex, setIndex: ex ? firstPendingSet(completed, ex.id, counts[ex.id] ?? ex.sets.length) : 0 };
}

/** Próximo exercício depois do índice dado, ou null se era o último. */
export function nextExerciseIndex(workout: Workout, index: number): number | null {
  return index + 1 < workout.exercises.length ? index + 1 : null;
}
