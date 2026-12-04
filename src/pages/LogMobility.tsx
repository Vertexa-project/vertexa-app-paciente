import { useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { MsIcon, MsArrowBack as ArrowLeft } from "@/components/icons";
import ExerciseThumb from "@/components/ExerciseThumb";
import { useLogMobility, useMobilityExercises } from "@/hooks/useMobility";
import {
  CONTEXTS, DIFFICULTY_VALUES, DURATION_MAX, DURATION_PRESETS, MAX_EXERCISES, MOBILITY_REGIONS, contextFromParam, draftProblem, mobilityErrorMessage,
  regionLabel, sessionsDoneText, weekProgressText, type MobilityContext, type MobilityRegionKey,
} from "@/lib/mobility";
import type { LogMobilityResult } from "@/lib/api";

const chip = (on: boolean) => `px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${on ? "gradient-orange text-primary-foreground border-transparent" : "bg-card text-muted-foreground border-border"}`;

/** Registro de uma sessão simples de mobilidade: região, duração, exercícios opcionais e dificuldade (0 a 10). Independente ou parte do treino. */
export default function LogMobility() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [context, setContext] = useState<MobilityContext>(contextFromParam(params.get("context")));
  const [regions, setRegions] = useState<MobilityRegionKey[]>([]);
  const [duration, setDuration] = useState<number | null>(10);
  const [custom, setCustom] = useState(false);
  const [difficulty, setDifficulty] = useState<number | null>(null);
  const [exerciseIds, setExerciseIds] = useState<string[]>([]);
  const [result, setResult] = useState<LogMobilityResult | null>(null);
  const clientKey = useRef(crypto.randomUUID());
  const library = useMobilityExercises();
  const save = useLogMobility();

  const options = useMemo(() => {
    const all = library.data ?? [];
    return regions.length === 0 ? all : all.filter((o) => o.regions.some((r) => (regions as string[]).includes(r)));
  }, [library.data, regions]);
  const problem = draftProblem({ regions, duration, difficulty, exerciseIds });
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const submit = () => {
    if (problem || save.isPending || duration == null || difficulty == null) return;
    save.mutate(
      { regions, durationMin: duration, difficulty, exerciseIds, context, workoutName: null, clientKey: clientKey.current },
      { onSuccess: setResult },
    );
  };

  if (result) {
    return (
      <div className="min-h-screen bg-background">
        <div className="max-w-[430px] mx-auto px-5 pt-14 pb-10 flex flex-col items-center text-center">
          <div className="w-20 h-20 rounded-full gradient-orange flex items-center justify-center mb-6 shadow-orange">
            <MsIcon name="check" size={40} className="text-primary-foreground" />
          </div>
          <h1 className="text-xl font-display font-bold text-foreground mb-2">Mobilidade registrada</h1>
          <p className="text-sm text-muted-foreground mb-6">{regions.map(regionLabel).join(", ")} · {duration} min · dificuldade {difficulty}/10</p>
          <div className="w-full bg-card rounded-2xl p-5 border border-border shadow-card mb-6" data-testid="mobility-result">
            <p className="text-xs text-muted-foreground mb-1">Mobilidade da semana</p>
            <p className="text-2xl font-display font-bold text-foreground">{weekProgressText(result.week)}</p>
            <p className="text-[11px] text-muted-foreground mt-1">{sessionsDoneText(result.week.done)}</p>
          </div>
          <button onClick={() => navigate("/workout-guide")} className="w-full py-4 rounded-2xl gradient-orange text-primary-foreground font-display font-bold text-base shadow-orange">Voltar ao treino</button>
          <button onClick={() => navigate("/home")} className="mt-3 text-sm text-muted-foreground font-medium">Voltar ao início</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-[430px] mx-auto px-5 pt-14 pb-10">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => navigate(-1)} aria-label="Voltar" className="w-10 h-10 rounded-full bg-card flex items-center justify-center shrink-0"><ArrowLeft size={20} className="text-foreground" /></button>
          <div className="min-w-0">
            <h1 className="text-xl font-display font-bold text-foreground">Registrar mobilidade</h1>
            <p className="text-[11px] text-muted-foreground mt-0.5">Uma sessão simples, em menos de um minuto</p>
          </div>
        </div>

        <section className="mb-6" aria-label="Quando foi">
          <p className="text-sm font-semibold text-foreground mb-2">Foi…</p>
          <div role="radiogroup" aria-label="Contexto da sessão" className="flex flex-wrap gap-2">
            {CONTEXTS.map((c) => (
              <button key={c.key} role="radio" aria-checked={context === c.key} onClick={() => setContext(c.key)} className={`${chip(context === c.key)} flex items-center gap-1.5`}>
                <MsIcon name={c.icon} size={16} />{c.label}
              </button>
            ))}
          </div>
        </section>

        <section className="mb-6" aria-label="Região">
          <p className="text-sm font-semibold text-foreground mb-2">Qual região?</p>
          <div className="flex flex-wrap gap-2">
            {MOBILITY_REGIONS.map((r) => (
              <button key={r.key} aria-pressed={regions.includes(r.key)} onClick={() => setRegions((prev) => toggle(prev, r.key))} className={chip(regions.includes(r.key))}>{r.label}</button>
            ))}
          </div>
        </section>

        <section className="mb-6" aria-label="Duração">
          <div className="flex items-center gap-2 mb-2"><MsIcon name="timer" size={16} className="text-primary" /><p className="text-sm font-semibold text-foreground">Quanto tempo?</p></div>
          <div className="flex gap-2 mb-3">
            {DURATION_PRESETS.map((d) => (
              <button key={d} aria-pressed={!custom && duration === d} onClick={() => { setCustom(false); setDuration(d); }} className={`flex-1 ${chip(!custom && duration === d)}`}>{d} min</button>
            ))}
            <button aria-pressed={custom} onClick={() => { setCustom(true); setDuration(null); }} className={`flex-1 ${chip(custom)}`}>Outra</button>
          </div>
          {custom ? (
            <div className="flex items-center gap-3 bg-card rounded-xl px-4 py-3 border border-border">
              <input
                type="number" inputMode="numeric" min={1} max={DURATION_MAX} aria-label="Minutos" value={duration ?? ""} placeholder="Minutos"
                onChange={(e) => setDuration(e.target.value === "" ? null : Math.max(1, Math.min(DURATION_MAX, Math.floor(Number(e.target.value)))))}
                className="flex-1 min-w-0 bg-transparent text-foreground text-sm font-semibold outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
              <span className="text-xs text-muted-foreground">minutos</span>
            </div>
          ) : null}
        </section>

        <section className="mb-6" aria-label="Exercícios">
          <p className="text-sm font-semibold text-foreground">Exercícios <span className="font-normal text-muted-foreground">(opcional)</span></p>
          <p className="text-[11px] text-muted-foreground mb-2">{regions.length > 0 ? "Da região que você escolheu." : "Escolha uma região para filtrar."}</p>
          {library.isLoading ? (
            <p className="text-xs text-muted-foreground" aria-busy="true">Carregando exercícios…</p>
          ) : library.isError ? (
            <p role="alert" className="text-xs text-red-400">Não foi possível carregar os exercícios. Você ainda pode registrar sem eles.</p>
          ) : options.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nenhum exercício para essa região ainda.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {options.map((o) => {
                const on = exerciseIds.includes(o.id);
                const blocked = !on && exerciseIds.length >= MAX_EXERCISES;
                return (
                  <li key={o.id}>
                    <button aria-pressed={on} disabled={blocked} onClick={() => setExerciseIds((prev) => toggle(prev, o.id))}
                      className={`w-full flex items-center gap-3 rounded-xl border p-2 text-left transition-all disabled:opacity-40 ${on ? "border-primary bg-primary/5" : "border-border bg-card"}`}>
                      <div className="w-14 h-12 rounded-lg overflow-hidden shrink-0"><ExerciseThumb src={o.mediaUrl} alt={o.name} /></div>
                      <span className="flex-1 min-w-0 text-xs font-semibold text-foreground break-words">{o.name}</span>
                      {on ? <MsIcon name="check_circle" filled size={20} className="text-primary shrink-0" /> : <MsIcon name="radio_button_unchecked" size={20} className="text-muted-foreground shrink-0" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="mb-8" aria-label="Dificuldade">
          <p className="text-sm font-semibold text-foreground">Como foi a dificuldade?</p>
          <p className="text-[11px] text-muted-foreground mb-2">0 = muito fácil · 10 = o máximo que consigo</p>
          <div role="radiogroup" aria-label="Dificuldade de 0 a 10" className="grid grid-cols-6 gap-1.5">
            {DIFFICULTY_VALUES.map((n) => (
              <button key={n} role="radio" aria-checked={difficulty === n} aria-label={`Dificuldade ${n}`} onClick={() => setDifficulty(n)}
                className={`h-10 rounded-lg text-xs font-semibold transition-colors ${difficulty === n ? "gradient-orange text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{n}</button>
            ))}
          </div>
        </section>

        <button onClick={submit} disabled={problem !== null || save.isPending} aria-busy={save.isPending}
          className="w-full py-4 rounded-2xl gradient-orange text-primary-foreground font-display font-bold text-base shadow-orange flex items-center justify-center gap-2 disabled:opacity-50 disabled:pointer-events-none">
          {save.isPending && <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />}
          {save.isPending ? "Salvando…" : "Salvar sessão"}
        </button>
        {problem && !save.isPending ? <p className="mt-3 text-center text-[11px] text-muted-foreground" data-testid="mobility-hint">{problem}</p> : null}
        {save.isError ? <p role="alert" className="mt-3 text-center text-xs text-red-400">{mobilityErrorMessage(save.error)}</p> : null}
      </div>
    </div>
  );
}
