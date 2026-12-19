import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { MsIcon } from "@/components/icons";
import type { MsIconName } from "@/components/icons/msPaths";
import { Skeleton } from "@/components/ui/skeleton";
import MuscleHeatMap from "@/components/home/MuscleHeatMap";
import { useAddWater } from "@/hooks/useAddWater";
import { useMyMuscleMap, useMyTrainingWeek } from "@/hooks/useTrainingWeek";
import { getHydrationTodayLiters, getMealAdherenceToday, getMyWorkoutPlan, getPendingSummary, getStreakSummary } from "@/lib/api";
import { WATER_GOAL_LITERS, mlToLiters } from "@/lib/hydrationMath";
import { EMPTY_TEXT, isEmptyPeriod } from "@/lib/muscleVolume";
import { STATE_LABEL, WEEKDAY_SHORT, dayAria, type DayState } from "@/lib/trainingWeek";

/** Uma cor por tema (guia do Ernani, Quadro #3445): água azul, dieta amarela, treino e sequência laranja, feito verde. */
const TONE: Record<string, string> = { water: "text-water", diet: "text-diet", streak: "text-training", workout: "text-training", cardio: "text-training", week: "text-done" };

interface TileProps {
  id: string; icon: MsIconName; title: string; to: string; loading: boolean; error: boolean; onRetry: () => void;
  span2?: boolean; footer?: ReactNode; children: ReactNode;
}

/** Cartão compacto do painel: esqueleto próprio enquanto carrega, falha com "Tentar novamente", e o corpo inteiro é um toque de 44 px+ para a tela do assunto. */
function Tile({ id, icon, title, to, loading, error, onRetry, span2, footer, children }: TileProps) {
  const navigate = useNavigate();
  const head = (
    <span className="t-rotulo flex items-center gap-1.5 text-muted-foreground">
      <MsIcon name={icon} size={18} className={`shrink-0 ${TONE[id] ?? "text-training"}`} aria-hidden />{title}
    </span>
  );
  return (
    <div data-testid={`dp-${id}`} className={`min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-card ${span2 ? "col-span-2" : ""}`}>
      {loading ? (
        <div className="p-3.5" aria-busy="true" data-testid={`dp-${id}-skeleton`}>{head}<Skeleton className="mt-2 h-7 w-16 rounded" /><Skeleton className="mt-2 h-3 w-full rounded" /></div>
      ) : error ? (
        <div className="flex min-h-[88px] flex-col justify-between gap-1 p-3.5">{head}<p className="text-[11px] text-muted-foreground">Não foi possível carregar agora.</p>
          <button type="button" onClick={onRetry} className="min-h-[44px] self-start text-[11px] font-semibold text-primary">Tentar novamente</button></div>
      ) : (
        <>
          <button type="button" onClick={() => navigate(to)} aria-label={title} className="block min-h-[44px] w-full p-3.5 text-left active:scale-[0.98] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {head}{children}
          </button>
          {footer}
        </>
      )}
    </div>
  );
}

const Main = ({ children, id }: { children: ReactNode; id: string }) => <p className="t-valor mt-1.5 text-foreground" data-testid={`dp-${id}-main`}>{children}</p>;
const Sub = ({ children }: { children: ReactNode }) => <p className="mt-0.5 break-words text-[11px] leading-snug text-muted-foreground">{children}</p>;
const Bar = ({ pct, label }: { pct: number; label: string }) => (
  <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></div>
);

function StreakTile() {
  // Mesma fonte e mesma regra da tela Sequência (/streak): o dia conta quando é cumprido.
  const q = useQuery({ queryKey: ["streakSummary"], queryFn: getStreakSummary });
  const s = q.data;
  return (
    <Tile id="streak" icon="local_fire_department" title="Sequência" to="/streak" loading={q.isPending} error={q.isError} onRetry={() => q.refetch()}>
      {s ? (<><Main id="streak">{s.streak} {s.streak === 1 ? "dia" : "dias"}</Main><Sub>{s.streak > 0 ? "seguidos cumprindo o plano" : "Cumpra o plano de hoje para começar"}{s.best > s.streak ? ` · recorde ${s.best}` : ""}</Sub></>)
        : (<><Main id="streak">—</Main><Sub>Sua sequência começa no primeiro dia cumprido.</Sub></>)}
    </Tile>
  );
}

function WaterTile() {
  const q = useQuery({ queryKey: ["hydrationToday"], queryFn: getHydrationTodayLiters });
  const add = useAddWater();
  const liters = q.data ?? 0;
  const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  return (
    <Tile id="water" icon="water_drop" title="Água" to="/habits" loading={q.isPending} error={q.isError} onRetry={() => q.refetch()}
      footer={<div className="px-3.5 pb-3.5"><button type="button" onClick={() => add.mutate(mlToLiters(250))} disabled={add.isPending} aria-label="Registrar 250 mL de água"
        className="t-botao flex min-h-[44px] w-full items-center justify-center gap-1 rounded-xl bg-action text-on-action disabled:opacity-60"><MsIcon name="add" size={16} aria-hidden />250 mL</button>
        {add.isError ? <p className="mt-1 text-[11px] text-destructive" role="alert">Não foi possível registrar.</p> : null}</div>}>
      <Main id="water">{fmt(liters)} L</Main>
      <Sub>{liters === 0 ? `Nada registrado hoje · meta ${fmt(WATER_GOAL_LITERS)} L` : `de ${fmt(WATER_GOAL_LITERS)} L`}</Sub>
      <Bar pct={Math.min(100, Math.round((liters / WATER_GOAL_LITERS) * 100))} label="Água de hoje" />
    </Tile>
  );
}

function DietTile() {
  const q = useQuery({ queryKey: ["mealAdherenceToday"], queryFn: getMealAdherenceToday });
  const m = q.data;
  const has = !!m && m.total > 0;
  return (
    <Tile id="diet" icon="restaurant" title="Dieta" to="/plan" loading={q.isPending} error={q.isError} onRetry={() => q.refetch()}>
      {has ? (<><Main id="diet">{m.done}/{m.total}</Main><Sub>refeições feitas hoje</Sub><Bar pct={Math.round((m.done / m.total) * 100)} label="Refeições de hoje" /></>)
        : (<><Main id="diet">—</Main><Sub>Sem plano alimentar publicado ainda. Quando a nutri publicar, as refeições aparecem aqui.</Sub></>)}
    </Tile>
  );
}

function WorkoutTile() {
  const plan = useQuery({ queryKey: ["workoutPlan"], queryFn: getMyWorkoutPlan });
  // Feito = treino CONCLUÍDO hoje (mesma regra da pendência 'Treino do dia não concluído'):
  // começar não conta; concluir com séries puladas conta, mesmo que a semana marque o dia como parcial.
  const pending = useQuery({ queryKey: ["pendingSummary"], queryFn: getPendingSummary });
  const list = plan.data ?? [];
  const today = list.find((w) => w.dayIndex === new Date().getDay());
  const done = pending.data ? !pending.data.workoutPending : null;
  return (
    <Tile id="workout" icon="fitness_center" title="Treino do dia" to="/workout-guide" span2 loading={plan.isPending} error={plan.isError} onRetry={() => plan.refetch()}>
      {list.length === 0 ? (<><Main id="workout">Sem treino ainda</Main><Sub>Seu treino aparece aqui quando a equipe publicar a ficha.</Sub></>)
        : !today ? (<><Main id="workout">Sem treino hoje</Main><Sub>Dia livre na sua ficha. Toque para ver seus treinos.</Sub></>)
        : (<>
          <div className="mt-1.5 flex items-start justify-between gap-2">
            <p className="min-w-0 font-display text-base font-bold leading-tight text-foreground" data-testid="dp-workout-main">Treino {today.letter} — {today.name}</p>
            {done != null ? <span data-testid="dp-workout-status" className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${done ? "bg-success/15 text-success" : "bg-primary/15 text-primary"}`}>{done ? "Feito" : "Pendente"}</span> : null}
          </div>
          <Sub>{today.exercises.length} {today.exercises.length === 1 ? "exercício" : "exercícios"}{today.estimatedMinutes > 0 ? ` · cerca de ${today.estimatedMinutes} min` : ""}</Sub>
        </>)}
    </Tile>
  );
}

const DOT: Record<DayState, string> = { realizado: "bg-success", parcial: "bg-warning", planejado: "bg-primary/40", sem_registro: "bg-muted-foreground/40", descanso: "bg-muted-foreground/30", nada_previsto: "bg-muted" };

function CardioTile() {
  const q = useMyTrainingWeek(null);
  const c = q.data?.cardio;
  return (
    <Tile id="cardio" icon="directions_run" title="Cardio" to="/log-activity" loading={q.isPending} error={q.isError || (!q.isPending && !c)} onRetry={() => q.refetch()}>
      {c ? (<>
        <Main id="cardio">{c.goal != null ? `${c.minutes}/${c.goal}` : c.minutes} min</Main>
        <Sub>{c.goal != null ? "de cardio na semana" : "na semana · sem meta de cardio"}</Sub>
        {c.pct != null ? <Bar pct={c.pct} label="Cardio da semana" /> : null}
      </>) : null}
    </Tile>
  );
}

function WeekTile() {
  const q = useMyTrainingWeek(null);
  const w = q.data;
  return (
    <Tile id="week" icon="calendar_month" title="Semana" to="/workout-guide" span2 loading={q.isPending} error={q.isError || (!q.isPending && !w)} onRetry={() => q.refetch()}>
      {w ? (<>
        <Main id="week">{w.strength.goal != null ? `${w.strength.done}/${w.strength.goal}` : w.strength.done} {w.strength.done === 1 && w.strength.goal == null ? "treino" : "treinos"}</Main>
        <Sub>{w.strength.goal != null ? "feitos na semana" : "feitos · sem meta definida no plano"}</Sub>
        <ul className="mt-2.5 grid grid-cols-7 gap-1" aria-label="Dias da semana" data-testid="dp-week-days">
          {w.days.map((d) => (
            <li key={d.date} aria-label={dayAria(d)} title={STATE_LABEL[d.state]} data-state={d.state} className="flex min-w-0 flex-col items-center gap-1">
              <span className={`text-[10px] font-medium uppercase ${d.is_today ? "text-primary" : "text-muted-foreground"}`}>{WEEKDAY_SHORT[d.dow - 1]}</span>
              <span className={`h-3 w-full max-w-[34px] rounded-full ${DOT[d.state]} ${d.is_today ? "ring-2 ring-primary ring-offset-1 ring-offset-card" : ""}`} />
            </li>
          ))}
        </ul>
      </>) : null}
    </Tile>
  );
}

function MuscleTile() {
  const q = useMyMuscleMap("week");
  const m = q.data;
  const empty = !!m && isEmptyPeriod(m.current);
  const noStrength = !!m && !empty && !m.current.has_strength;
  return (
    <Tile id="muscles" icon="fitness_center" title="Mapa muscular da semana" to="/workout-guide" span2 loading={q.isPending} error={q.isError} onRetry={() => q.refetch()}>
      {!m ? null : empty || noStrength ? (<><Main id="muscles">—</Main><Sub>{empty ? EMPTY_TEXT : "Sem treino de força registrado no período"}. O mapa se colore conforme você registra os treinos da semana.</Sub></>)
        : (<><div className="mt-2"><MuscleHeatMap map={m} /></div><Sub>Cor pelo volume de séries de cada grupo nesta semana.</Sub></>)}
    </Tile>
  );
}

/** Painel do dia no Início: cartões lado a lado, cada um com carregamento, vazio e falha próprios. Só dados e hooks que já existiam; as consultas disparam em paralelo (cada cartão monta junto). */
export default function DayPanel() {
  return (
    <section aria-label="Painel do dia" className="mb-5" data-testid="day-panel">
      <div className="grid grid-cols-2 gap-3">
        <StreakTile />
        <WaterTile />
        <WorkoutTile />
        <DietTile />
        <CardioTile />
        <WeekTile />
        <MuscleTile />
      </div>
    </section>
  );
}
