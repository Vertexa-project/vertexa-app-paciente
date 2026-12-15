// Séries do exercício na execução (Quadro #3118): carga e repetições FEITAS por série (já com o prescrito),
// série extra e nota do paciente. Controlado pela tela: não guarda estado próprio além de "nota aberta".
import { useState } from "react";
import { StickyNote } from "lucide-react";
import { MsCheckCircle as CheckCircle2 } from "@/components/icons";
import type { Exercise } from "@/data/workoutData";
import { formatWeight, MAX_NOTE_LENGTH, MAX_SETS_PER_EXERCISE, type SetEntry } from "@/lib/workoutRecord";

interface Props {
  exercise: Exercise;
  entries: SetEntry[];
  done: boolean[];
  setIndex: number;
  isResting: boolean;
  error: string | null;
  note: string;
  onEntry: (index: number, field: keyof SetEntry, value: string) => void;
  onAddSet: () => void;
  onNote: (value: string) => void;
}

const inputCls = "h-11 rounded-lg bg-background border border-border text-center text-base font-bold text-foreground tabular-nums focus:outline-none focus:ring-2 focus:ring-primary";

export default function ExerciseSetsEditor({ exercise, entries, done, setIndex, isResting, error, note, onEntry, onAddSet, onNote }: Props) {
  const [noteOpen, setNoteOpen] = useState(false);
  return (
    <>
      <div className="flex flex-col gap-2 mb-3">
        {entries.map((e, i) => {
          const isDone = done[i] === true;
          const isCurrent = i === setIndex && !isResting;
          const planned = exercise.sets[i];
          return (
            <div key={i} className="flex items-start gap-3" data-testid={`set-row-${i}`}>
              <div className="flex flex-col items-center w-8 pt-3">
                {isDone ? (
                  <div className="w-7 h-7 rounded-full bg-emerald-500 flex items-center justify-center">
                    <CheckCircle2 size={16} className="text-white" />
                  </div>
                ) : (
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${isCurrent ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground"}`}>
                    {i + 1}
                  </div>
                )}
              </div>
              <div className={`flex-1 min-w-0 rounded-xl px-3 py-2 transition-all ${isCurrent ? "bg-card border-2 border-primary" : isDone ? "bg-card/40 border border-emerald-500/20" : "bg-card border border-transparent"}`}>
                <div className="flex items-center gap-2">
                  <input
                    data-testid="set-weight-input"
                    aria-label={`Carga feita na série ${i + 1}, em kg`}
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={7}
                    value={e.weight}
                    onChange={(ev) => onEntry(i, "weight", ev.target.value)}
                    className={`${inputCls} w-[84px]`}
                  />
                  <span className="text-xs text-muted-foreground w-5">kg</span>
                  <input
                    data-testid="set-reps-input"
                    aria-label={`Repetições feitas na série ${i + 1}`}
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={3}
                    value={e.reps}
                    onChange={(ev) => onEntry(i, "reps", ev.target.value)}
                    className={`${inputCls} w-[68px]`}
                  />
                  <span className="text-xs text-muted-foreground">reps</span>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {planned ? `Prescrito: ${planned.reps} reps · ${planned.weight > 0 ? `${formatWeight(planned.weight)} kg` : "peso do corpo"}` : "Série extra"}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {error && (
        <p role="alert" data-testid="set-error" className="mb-3 text-xs font-medium text-red-400">
          {error}
        </p>
      )}

      <div className="flex gap-2 mb-5">
        <button
          type="button"
          data-testid="add-set"
          onClick={onAddSet}
          disabled={entries.length >= MAX_SETS_PER_EXERCISE}
          className="flex-1 min-h-[44px] rounded-xl bg-card border border-border text-sm font-medium text-foreground disabled:opacity-50"
        >
          + Adicionar série
        </button>
        <button
          type="button"
          data-testid="exercise-note-open"
          aria-expanded={noteOpen}
          onClick={() => setNoteOpen((o) => !o)}
          className="flex-1 min-h-[44px] rounded-xl bg-card border border-border text-sm font-medium text-foreground inline-flex items-center justify-center gap-1.5"
        >
          <StickyNote size={14} /> {noteOpen ? "Fechar" : note ? "Editar anotação" : "Anotar"}
        </button>
      </div>

      {noteOpen && (
        <div className="mb-5">
          <label htmlFor={`note-${exercise.id}`} className="block text-xs text-muted-foreground mb-1">
            Sua anotação neste exercício (o profissional vê)
          </label>
          <textarea
            id={`note-${exercise.id}`}
            data-testid="exercise-note-input"
            value={note}
            maxLength={MAX_NOTE_LENGTH}
            rows={3}
            onChange={(ev) => onNote(ev.target.value)}
            placeholder="Ex.: senti o ombro direito, subi a carga, aparelho ocupado…"
            className="w-full rounded-xl bg-card border border-border p-3 text-base text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <p className="mt-1 text-right text-[11px] text-muted-foreground">{note.length}/{MAX_NOTE_LENGTH}</p>
        </div>
      )}
      {!noteOpen && note.trim() && (
        <p data-testid="exercise-note-preview" className="mb-5 text-xs text-muted-foreground italic line-clamp-2">“{note.trim()}”</p>
      )}
    </>
  );
}
