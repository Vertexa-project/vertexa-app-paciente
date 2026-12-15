// Peças da pré-consulta por seção (#1497): escolha da especialidade, progresso, aviso de emergência e campo com "Não sei / Não se aplica".
import { AREA_CHOICES, EMERGENCY_NOTICE, MAX_ANSWER_CHARS, QUICK_ANSWERS, type ChosenArea, type PreConsultaQuestion } from "@/lib/preConsulta";

export const fieldClass = "min-h-11 w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40";

export function AreaChoice({ value, onChange, onContinue }: { value: ChosenArea | null; onChange: (a: ChosenArea) => void; onContinue: () => void }) {
  return (
    <section aria-label="Escolha da especialidade" className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-foreground">Qual consulta você vai fazer?</h2>
        <p className="mt-1 text-sm text-muted-foreground">Escolha a especialidade. Você responde só as perguntas dela.</p>
      </div>
      <div role="radiogroup" aria-label="Especialidade" className="space-y-2">
        {AREA_CHOICES.map((c) => {
          const on = value === c.value;
          return (
            <button
              key={c.value} type="button" role="radio" aria-checked={on} onClick={() => onChange(c.value)}
              className={`flex min-h-14 w-full flex-col items-start justify-center rounded-xl border px-4 py-2.5 text-left transition-colors ${on ? "border-primary bg-primary/10" : "border-border bg-card"}`}
            >
              <span className="text-sm font-semibold text-foreground">{c.label}</span>
              <span className="text-xs text-muted-foreground">{c.hint}</span>
            </button>
          );
        })}
      </div>
      <button type="button" disabled={!value} onClick={onContinue} className="min-h-11 w-full rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">
        Continuar
      </button>
    </section>
  );
}

export function StepProgress({ current, total, title }: { current: number; total: number; title: string | null }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">Seção {current} de {total}</span>
      </div>
      <div role="progressbar" aria-label="Progresso da pré-consulta" aria-valuemin={1} aria-valuemax={total} aria-valuenow={current} aria-valuetext={`Seção ${current} de ${total}`} className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.round((current / total) * 100)}%` }} />
      </div>
      {title ? <h2 className="break-words pt-1 text-base font-semibold text-foreground">{title}</h2> : null}
    </div>
  );
}

/** Aviso fixo (sempre aberto) no começo da seção de sintomas do coração. */
export function EmergencyNotice() {
  return (
    <aside role="note" aria-label="Aviso de segurança" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground">
      <p className="font-semibold text-destructive">Atenção</p>
      <p className="mt-0.5">{EMERGENCY_NOTICE}</p>
    </aside>
  );
}

interface FieldProps {
  q: PreConsultaQuestion; index: number; value: string; disabled?: boolean; quick: boolean;
  onChange: (v: string) => void;
}

/** Pergunta com campo curto/longo; no modo por seção, traz os botões rápidos "Não sei" e "Não se aplica" (tocar de novo desfaz). */
export function QuestionField({ q, index, value, disabled, quick, onChange }: FieldProps) {
  return (
    <li>
      <label htmlFor={`q-${q.id}`} className="mb-1.5 block text-sm font-medium text-foreground">{index}. {q.label}</label>
      {q.type === "short" ? (
        <input id={`q-${q.id}`} className={fieldClass} value={value} maxLength={MAX_ANSWER_CHARS} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <textarea id={`q-${q.id}`} rows={3} className={fieldClass} value={value} maxLength={MAX_ANSWER_CHARS} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
      )}
      {quick ? (
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={`Respostas rápidas da pergunta ${index}`}>
          {QUICK_ANSWERS.map((a) => {
            const on = value.trim() === a;
            return (
              <button
                key={a} type="button" aria-pressed={on} disabled={disabled} onClick={() => onChange(on ? "" : a)}
                className={`min-h-11 rounded-full border px-4 text-sm font-medium ${on ? "border-primary bg-primary/10 text-primary-ink" : "border-border bg-card text-foreground"}`}
              >
                {a}
              </button>
            );
          })}
        </div>
      ) : null}
    </li>
  );
}
