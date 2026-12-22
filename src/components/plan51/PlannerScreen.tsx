import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { P51Icon } from "./icons";
import { n0 } from "./format";
import { useDay } from "./usePlan51";
import { chosenOption, diffText, simulate, type Chosen } from "@/lib/plan51/dayTotals";
import { optionKcal } from "@/lib/plan51/macros";

/**
 * Tela 7: Planejar meu dia. SIMULAÇÃO: troca a opção de cada refeição e mostra o total contra o plano.
 * "Usar estas opções hoje" só troca a opção sugerida, guardada no aparelho (por paciente e dia). Nada vai ao banco:
 * esta tela não importa nenhuma função de gravação.
 */
export default function PlannerScreen() {
  const navigate = useNavigate();
  const day = useDay();
  const [edited, setPicks] = useState<Chosen | null>(null);
  // Sem mexer, mostra a opção já sugerida (a do aparelho, que carrega depois do plano); mexeu, vale o que o paciente marcou.
  const picks: Chosen | null = edited ?? (day.plan ? Object.fromEntries(day.plan.meals.map((m) => [m.id, chosenOption(m, day.chosen).index])) : null);

  const back = (
    <header className="flex items-center gap-4 pb-4">
      <button type="button" aria-label="Voltar" onClick={() => navigate("/plan")} className="flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-card text-foreground"><P51Icon name="back" size={24} /></button>
      <h1 className="font-display text-[28px] font-bold text-foreground">Planejar meu dia</h1>
    </header>
  );
  if (day.isPending || !day.plan || !picks) return <div>{back}{day.isPending ? <div className="h-40 animate-pulse rounded-3xl bg-card" /> : <p className="py-10 text-center text-muted-foreground">Seu plano alimentar ainda não chegou.</p>}</div>;

  const sim = simulate(day.plan, picks);
  return (
    <div className="flex flex-col gap-3 pb-24" data-testid="p51-planner-screen">
      {back}
      <p className="rounded-2xl bg-diet-fill/15 px-4 py-3 text-center text-[15px] font-semibold text-diet">Simulação · nada é registrado</p>
      <section className="rounded-[28px] border border-border p-5" style={{ background: "linear-gradient(160deg, var(--training-bg), var(--surface) 60%)" }}>
        <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Total do dia</p>
        <p className="mt-1 flex items-baseline gap-1.5"><span data-testid="p51-sim-total" className="font-display text-6xl font-light leading-none text-foreground">{n0(sim.kcal)}</span><span className="text-muted-foreground">kcal</span></p>
        <p data-testid="p51-sim-diff" className={`mt-2 text-[15px] ${sim.diff > 0 ? "font-semibold text-action-text" : "text-muted-foreground"}`}>{diffText(sim.diff, sim.planKcal, day.total?.fromTarget)}</p>
      </section>
      {day.plan.meals.map((m) => (
        <section key={m.id} className="rounded-[24px] border border-border bg-card p-4">
          <div className="flex items-baseline justify-between pb-3"><h2 className="text-lg font-semibold text-foreground">{m.name}</h2><span className="text-[15px] text-muted-foreground">{m.time}</span></div>
          <div role="radiogroup" aria-label={`Opção de ${m.name}`} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(m.options.length, 4)}, minmax(0, 1fr))` }}>
            {m.options.map((o) => {
              const on = picks[m.id] === o.index;
              return (
                <button key={o.index} type="button" role="radio" aria-checked={on} onClick={() => setPicks({ ...picks, [m.id]: o.index })}
                  className={`flex min-h-[64px] flex-col items-center justify-center rounded-2xl border bg-muted/40 ${on ? "border-brand" : "border-border"}`}>
                  <span className={`text-[15px] font-bold ${on ? "text-action-text" : "text-foreground"}`}>{o.code}</span>
                  <span className="text-[13px] text-muted-foreground">{n0(optionKcal(o))}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
      <div className="fixed inset-x-0 z-40 mx-auto max-w-[430px] bg-gradient-to-t from-background via-background/95 to-transparent px-5 pt-6" style={{ bottom: "calc(76px + env(safe-area-inset-bottom, 0px))" }}>
        <button type="button" data-testid="p51-use-options" onClick={() => { day.setChosen(picks); navigate("/plan"); }} className="min-h-14 w-full rounded-full bg-action text-lg font-bold text-on-action shadow-lg shadow-black/40">Usar estas opções hoje</button>
      </div>
    </div>
  );
}
