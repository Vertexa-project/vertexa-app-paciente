import { P51Icon } from "./icons";
import Ring from "./Ring";
import { COLORS, n0 } from "./format";
import { ringFraction } from "@/lib/plan51/dayTotals";
import type { Remaining } from "@/lib/plan51/dayTotals";
import type { Macros } from "@/lib/plan51/types";

type Goals = { protein_g: number | null; carb_g: number | null; fat_g: number | null };

/** Tela 1: card "Restante hoje" com anel, e Proteína/Carbo/Gordura em anéis "de N g". */
export default function DayCard({ total, fromTarget, eaten, rem, goals }: { total: number; fromTarget?: boolean; eaten: Macros; rem: Remaining; goals: Goals }) {
  const rows = [
    { k: "Proteína", v: eaten.protein_g, g: goals.protein_g, c: COLORS.protein },
    { k: "Carbo", v: eaten.carb_g, g: goals.carb_g, c: COLORS.carb },
    { k: "Gordura", v: eaten.fat_g, g: goals.fat_g, c: COLORS.fat },
  ];
  return (
    <>
      <section aria-label="Restante hoje" className="flex items-center justify-between rounded-[28px] border border-border p-5" style={{ background: "linear-gradient(160deg, var(--training-bg), var(--surface) 60%)" }}>
        <div className="min-w-0">
          <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Restante hoje</p>
          <p className="mt-1 flex items-baseline gap-1.5">
            <span data-testid="p51-remaining" className="font-display text-[56px] font-light leading-none text-foreground">{n0(rem.remaining)}</span>
            <span className="text-base text-muted-foreground">kcal</span>
          </p>
          {rem.over > 0 ? <p data-testid="p51-over" className="mt-1 text-sm font-bold text-action-text">{n0(rem.over)} kcal acima</p> : null}
          <p data-testid="p51-progress" className="mt-2 text-[12px] font-medium uppercase tracking-wide text-muted-foreground">{n0(eaten.kcal)} de {n0(total)}{fromTarget ? " da meta" : ""} · {rem.pct}%</p>
        </div>
        <Ring fraction={ringFraction(eaten.kcal, total)} size={110} stroke={13} color="var(--brand)" label={`${rem.pct}% do dia`}>
          <P51Icon name="fire" size={30} className="text-foreground" />
        </Ring>
      </section>
      <div className="mt-3 grid grid-cols-3 gap-3">
        {rows.map((r) => (
          <div key={r.k} data-testid={`p51-macro-${r.k}`} className="flex flex-col items-center gap-1.5 rounded-[22px] border border-border bg-card px-2 py-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{r.k}</p>
            <Ring fraction={ringFraction(r.v, r.g)} size={52} stroke={6} color={r.c} label={r.k}>
              <span className="text-[11px] text-foreground">{r.g == null ? "—" : `${n0(r.v)}g`}</span>
            </Ring>
            <p className="text-[11px] text-muted-foreground">{r.g == null ? "—" : `de ${n0(r.g)} g`}</p>
          </div>
        ))}
      </div>
    </>
  );
}
