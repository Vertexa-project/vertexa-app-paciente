import { goalText, goalsText, NO_DATA, periodText, streakText, type WeekPoints } from "@/lib/weekPoints";

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-muted/40 p-3">
      <p className={`font-display font-bold text-foreground break-words leading-tight ${value === NO_DATA ? "text-xs" : "text-base"}`}>{value}</p>
      <p className="mt-1 text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}

/** Card de pontos: últimos 7 dias. O texto vem do servidor e só elogia o que o registro confirma. */
export default function PointsCard({ points: p }: { points: WeekPoints }) {
  return (
    <section aria-label="Card de pontos" data-testid="points-card" className="mb-4 rounded-2xl bg-card p-4">
      <h2 className="text-sm font-semibold text-foreground">Card de pontos</h2>
      <p className="mb-3 text-[11px] text-muted-foreground">Últimos 7 dias: {periodText(p)}</p>
      <div className="grid grid-cols-3 gap-2">
        <Metric label="VRI de 100" value={p.vri == null ? NO_DATA : String(p.vri)} />
        <Metric label="Sequência" value={streakText(p)} />
        <Metric label="Metas cumpridas" value={goalsText(p)} />
      </div>
      {p.goals.length > 0 && (
        <>
          <ul className="mt-3 space-y-1 text-xs">
            {p.goals.map((g) => (
              <li key={g.area} className="flex flex-wrap justify-between gap-x-3">
                <span className="text-foreground">{g.label}</span>
                <span className="text-muted-foreground">{goalText(g)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-[10px] text-muted-foreground">Meta cumprida = 80% do previsto.</p>
        </>
      )}
      <div className="mt-3 space-y-2">
        <div data-testid="points-strong" className="rounded-xl border border-border p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">Ponto forte</p>
          <p className="mt-1 text-sm text-foreground">{p.strong?.text ?? p.strong_empty}</p>
        </div>
        <div data-testid="points-improve" className="rounded-xl border border-border p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Para melhorar</p>
          <p className="mt-1 text-sm text-foreground">{p.improve?.text ?? p.improve_empty}</p>
        </div>
      </div>
    </section>
  );
}
