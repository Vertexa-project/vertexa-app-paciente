import { useState } from "react";
import { MsIcon } from "@/components/icons";
import type { MsIconName } from "@/components/icons/msPaths";
import { useMyTrainingWeek } from "@/hooks/useTrainingWeek";
import {
  STATE_HELP, STATE_ICON, STATE_LABEL, WEEKDAY_SHORT, cardioSub, cardioText, coverageText, dayAria, dayBR, mobilitySub, mobilityText, strengthSourceNote, strengthSub, strengthText, weekLabel,
  type DayState,
} from "@/lib/trainingWeek";

const STATE_CLASS: Record<DayState, string> = {
  realizado: "border-success/50 bg-success/10 text-success",
  parcial: "border-warning/60 bg-warning/10 text-foreground",
  planejado: "border-primary/40 bg-primary/5 text-primary",
  sem_registro: "border-dashed border-muted-foreground/50 text-muted-foreground",
  descanso: "border-info/40 bg-info/10 text-foreground",
  nada_previsto: "border-border text-muted-foreground",
};

function Block({ icon, title, main, sub, pct, note, testId }: { icon: MsIconName; title: string; main: string; sub: string; pct: number | null; note?: string | null; testId: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-border p-3" data-testid={testId}>
      <div className="flex items-center gap-2">
        <MsIcon name={icon} size={20} className="shrink-0 text-primary" />
        <p className="text-sm font-semibold text-foreground">{title}</p>
      </div>
      <p className="mt-1 text-lg font-display font-bold text-foreground" data-testid={`${testId}-main`}>{main}</p>
      {pct != null ? (
        <div role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
      ) : null}
      <p className="mt-1 break-words text-[11px] text-muted-foreground">{sub}</p>
      {note ? <p className="mt-1 break-words text-[11px] text-muted-foreground">{note}</p> : null}
    </div>
  );
}

/**
 * "Minha semana" no Treino (cartão 2055, Entrega 2): força, cardio e mobilidade (feito x meta, extras à parte), calendário dia a dia e semanas anteriores.
 * Sem meta aparece "Sem meta" (nunca 0%). Dia futuro nunca é atraso. As contas vêm prontas do servidor; aqui só se mostra.
 */
export default function TrainingWeekCard() {
  const [weekStart, setWeekStart] = useState<string | null>(null);
  const { data: week, isLoading, isError, refetch } = useMyTrainingWeek(weekStart);

  if (isLoading) return <div className="rounded-2xl border border-border bg-card p-4 text-[11px] text-muted-foreground shadow-card" aria-busy="true">Carregando sua semana…</div>;
  if (isError || !week) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-card p-4 shadow-card">
        <p className="text-[11px] text-muted-foreground">Não foi possível carregar sua semana agora.</p>
        <button onClick={() => refetch()} className="text-[11px] font-semibold text-primary">Tentar novamente</button>
      </div>
    );
  }
  const states = Array.from(new Set(week.days.map((d) => d.state)));
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-card" data-testid="training-week-card">
      <p className="text-sm font-semibold text-foreground">Minha semana</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <button aria-label="Semana anterior" onClick={() => setWeekStart(week.prev_week)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border text-foreground">
          <MsIcon name="chevron_left" size={22} />
        </button>
        <span className="min-w-0 text-center text-xs text-muted-foreground" data-testid="training-week-range">{weekLabel(week)}</span>
        <button aria-label="Próxima semana" disabled={week.next_week == null} onClick={() => setWeekStart(week.next_week)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border text-foreground disabled:opacity-40">
          <MsIcon name="chevron_right" size={22} />
        </button>
      </div>

      <div className="mt-3 space-y-2">
        <Block icon="fitness_center" title="Força" main={strengthText(week.strength)} sub={strengthSub(week.strength)} pct={week.strength.pct} note={strengthSourceNote(week.strength)} testId="tw-strength" />
        <Block icon="directions_run" title="Cardio" main={cardioText(week.cardio)} sub={cardioSub(week.cardio)} pct={week.cardio.pct} testId="tw-cardio" />
        <Block icon="self_improvement" title="Mobilidade" main={mobilityText(week.mobility)} sub={mobilitySub(week.mobility)} pct={week.mobility.pct} testId="tw-mobility" />
      </div>

      <ul className="mt-3 grid grid-cols-7 gap-0.5" aria-label="Calendário da semana" data-testid="tw-calendar">
        {week.days.map((d) => (
          <li key={d.date} aria-label={dayAria(d)} data-state={d.state} className={`flex min-w-0 flex-col items-center gap-0.5 rounded-lg border px-0 py-1.5 text-center ${STATE_CLASS[d.state]} ${d.is_today ? "ring-2 ring-primary" : ""}`}>
            <span className="text-[10px] font-medium uppercase">{WEEKDAY_SHORT[d.dow - 1]}</span>
            <span className="text-xs font-bold">{dayBR(d.date).slice(0, 2)}</span>
            <MsIcon name={STATE_ICON[d.state]} size={18} filled={d.state === "realizado"} />
            <span className="w-full whitespace-pre-line text-[9px] leading-tight tracking-tight [overflow-wrap:normal] [word-break:keep-all]">{STATE_LABEL[d.state].replace(" ", "\n")}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-muted-foreground" data-testid="tw-legend">{states.map((s) => `${STATE_LABEL[s]}: ${STATE_HELP[s]}`).join(" · ")}</p>
      <p className="mt-2 text-xs text-foreground" data-testid="tw-coverage">{coverageText(week.coverage)}</p>
      <p className="mt-1 text-[11px] text-muted-foreground">Não registrar não significa que você não treinou: registre para a equipe acompanhar. Treino além da meta aparece como extra.</p>
    </div>
  );
}
