import type { CollectiveGoal } from "@/lib/api";
import { fmtM } from "@/lib/expeditions";

/** Meta coletiva do Cume Coletivo: a clínica inteira somando metros no mês. Só agregado: nunca mostra quem subiu quanto. */
export default function CollectiveGoalCard({ goal }: { goal: CollectiveGoal }) {
  const total = goal.goal ?? 8848;
  const meters = goal.meters ?? 0;
  const pct = Math.min(100, Math.round((meters / Math.max(1, total)) * 100));
  const n = goal.contributors ?? 0;
  return (
    <section className="mt-4 rounded-3xl bg-surface border border-foreground/5 p-4" data-testid="collective-card" aria-label="Meta coletiva da clínica">
      <p className="text-[11px] tracking-[0.14em] text-muted-foreground font-semibold uppercase">Cume Coletivo · meta da clínica</p>
      <p className="mt-1 text-base font-display font-bold text-foreground" data-testid="collective-meters">{fmtM(meters)} de {fmtM(total)} neste mês</p>
      <div className="mt-3 h-2 w-full rounded-full bg-foreground/10 overflow-hidden" role="progressbar" aria-label="Meta coletiva do mês" aria-valuemin={0} aria-valuemax={total} aria-valuenow={Math.min(meters, total)}>
        <div className="h-full rounded-full bg-diet-fill" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground" data-testid="collective-note">
        {goal.reached ? "A clínica chegou ao cume! Quem contribuiu ganhou o selo Cume Coletivo." : `${n === 0 ? "Ninguém subiu ainda" : n === 1 ? "1 pessoa já subiu" : `${n} pessoas já subiram`} · faltam ${fmtM(goal.remaining ?? Math.max(0, total - meters))}`}
        {(goal.my_meters ?? 0) > 0 ? ` · você: ${fmtM(goal.my_meters ?? 0)}` : ""}
      </p>
    </section>
  );
}
