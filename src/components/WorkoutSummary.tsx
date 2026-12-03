import { MsFitnessCenter, MsTimer, MsLocalFire } from "@/components/icons";

/** Linha do treino com ícones (Quadro #2279): exercícios = haltere, duração = cronômetro, kcal = fogo. */
export default function WorkoutSummary({ w, className = "" }: { w: { exercises: unknown[]; estimatedMinutes: number; estimatedCalories: number }; className?: string }) {
  const n = w.exercises.length;
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-2.5 gap-y-0.5 ${className}`} data-testid="workout-summary">
      <span className="inline-flex items-center gap-1"><MsFitnessCenter size={14} />{n} {n === 1 ? "exercício" : "exercícios"}</span>
      {w.estimatedMinutes > 0 && <span className="inline-flex items-center gap-1"><MsTimer size={14} />~{w.estimatedMinutes} min</span>}
      {w.estimatedCalories > 0 && <span className="inline-flex items-center gap-1"><MsLocalFire size={14} />~{w.estimatedCalories} kcal</span>}
    </span>
  );
}
