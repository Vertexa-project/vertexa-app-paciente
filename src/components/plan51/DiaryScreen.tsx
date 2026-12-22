import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { P51Icon } from "./icons";
import { foodIconName } from "./foodIcon";
import Ring from "./Ring";
import { COLORS, n0 } from "./format";
import { PLAN51_KEY, useDay } from "./usePlan51";
import { getFoodEntriesRange, getMealLogsRange } from "@/lib/api/plan51";
import { planTotalText, ringFraction } from "@/lib/plan51/dayTotals";
import { summarizeWeek, WEEK_LETTERS, weekKeys } from "@/lib/plan51/diaryWeek";

const WEEKDAY = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Tela 6: Meu diário. Seta de voltar (sem X), semana S T Q Q S S D, total do plano, macros e registros do dia com a origem. */
export default function DiaryScreen() {
  const navigate = useNavigate();
  const day = useDay();
  const today = new Date();
  const wk = weekKeys(today);
  const logsQ = useQuery({ queryKey: [...PLAN51_KEY, "logs", "week", wk[0]], queryFn: () => getMealLogsRange(wk[0], wk[6]), enabled: !!day.plan });
  const entriesQ = useQuery({ queryKey: [...PLAN51_KEY, "entries", "week", wk[0]], queryFn: () => getFoodEntriesRange(wk[0], wk[6]), enabled: !!day.plan });
  const [picked, setPicked] = useState<string | null>(null);

  const back = (
    <header className="flex items-center gap-4 pb-4">
      <button type="button" aria-label="Voltar" onClick={() => navigate("/plan")} className="flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-card text-foreground"><P51Icon name="back" size={24} /></button>
      <h1 className="font-display text-[28px] font-bold text-foreground">Meu diário</h1>
    </header>
  );
  if (day.isPending || (day.plan && (logsQ.isPending || entriesQ.isPending))) return <div data-testid="p51-diary-loading">{back}<div className="h-56 animate-pulse rounded-3xl bg-card" /></div>;
  if (!day.plan || !day.total || !day.goals) return <div>{back}<p className="py-10 text-center text-muted-foreground">Seu plano alimentar ainda não chegou. Quando ele chegar, seu diário aparece aqui.</p></div>;

  const sum = summarizeWeek(day.plan, today, logsQ.data ?? [], entriesQ.data ?? []);
  const sel = sum.days.find((d) => d.day === (picked ?? day.todayKey)) ?? sum.days[0];
  const isToday = sel.day === day.todayKey;
  const [y, m, d] = sel.day.split("-").map(Number);
  const wd = WEEKDAY[new Date(y, m - 1, d).getDay()];
  const rows = [
    { k: "Proteína", v: sel.eaten.protein_g, g: day.goals.protein_g, c: COLORS.protein },
    { k: "Carbo", v: sel.eaten.carb_g, g: day.goals.carb_g, c: COLORS.carb },
    { k: "Gordura", v: sel.eaten.fat_g, g: day.goals.fat_g, c: COLORS.fat },
  ];
  const tot = day.total.kcal;
  return (
    <div className="flex flex-col gap-3" data-testid="p51-diary">
      {back}
      <section className="rounded-[28px] border border-border bg-card p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Esta semana · média</p>
            <p className="mt-1 flex items-baseline gap-1.5"><span data-testid="p51-avg" className="font-display text-5xl font-light leading-none text-foreground">{n0(sum.avgKcal)}</span><span className="text-muted-foreground">kcal/dia</span></p>
          </div>
          {sum.pctPlan != null ? <p data-testid="p51-pct" className="pt-1 text-[12px] font-bold uppercase tracking-wide text-success">{sum.pctPlan}% no plano</p> : null}
        </div>
        <div className="relative mt-5 flex h-28 items-end justify-between gap-2" role="group" aria-label="Semana">
          <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-muted-foreground/40" style={{ bottom: `${Math.min(100, 100 / 1.15)}%` }} aria-hidden />
          {sum.days.map((dd, i) => {
            const h = Math.round(Math.min(1.15, dd.eaten.kcal / tot) / 1.15 * 100);
            const on = dd.day === sel.day;
            return (
              <button key={dd.day} type="button" data-testid={`p51-bar-${dd.day}`} aria-pressed={on} aria-label={`${cap(WEEKDAY[(i + 1) % 7])}: ${n0(dd.eaten.kcal)} kcal`} onClick={() => setPicked(dd.day)} className="flex h-full min-w-[32px] flex-1 flex-col items-center justify-end">
                <span className="flex w-5 flex-1 items-end rounded-full bg-muted"><span className="w-full rounded-full" style={{ height: `${h}%`, background: dd.day === day.todayKey ? "var(--brand)" : "var(--border)" }} /></span>
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex justify-between gap-2">{WEEK_LETTERS.map((l, i) => <span key={i} className={`flex-1 text-center text-sm ${sum.days[i].day === sel.day ? "font-bold text-action-text" : "text-muted-foreground"}`}>{l}</span>)}</div>
        <p className="mt-3 text-[12px] uppercase tracking-wide text-muted-foreground">--- {day.total.fromTarget ? `Meta ${n0(tot)} kcal` : planTotalText(day.plan)}</p>
        {day.total.fromTarget ? <p className="text-[12px] uppercase tracking-wide text-muted-foreground" data-testid="p51-plan-total">{planTotalText(day.plan)}</p> : null}
      </section>

      <div className="grid grid-cols-3 gap-3">
        {rows.map((r) => (
          <div key={r.k} className="flex flex-col items-center gap-1.5 rounded-[22px] border border-border bg-card px-2 py-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{r.k}</p>
            <Ring fraction={ringFraction(r.v, r.g)} size={64} stroke={7} color={r.c} label={r.k}><span className="text-xs text-foreground">{r.g == null ? "—" : `${n0(r.v)}g`}</span></Ring>
            <p className="text-[11px] text-muted-foreground">{r.g == null ? "—" : `de ${n0(r.g)} g`}</p>
          </div>
        ))}
      </div>

      <div className="mt-2 flex items-baseline justify-between gap-3">
        <h2 className="text-[12px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{isToday ? `Hoje · ${cap(wd)}, ${d}` : `${cap(wd)}, ${d}`}</h2>
        <p data-testid="p51-diary-daytotal" className="text-right text-[12px] text-muted-foreground">
          <span className="font-semibold text-foreground">{n0(sel.eaten.kcal)} kcal</span> consumidas
          {" · "}{sel.eaten.kcal > tot ? <span className="font-semibold text-action-text">{n0(sel.eaten.kcal - tot)} acima</span> : <>{n0(tot - sel.eaten.kcal)} restantes</>}
        </p>
      </div>
      {sel.items.length === 0 ? <p className="rounded-2xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">Nada registrado neste dia.</p> : (
        <ul className="flex flex-col gap-3" data-testid="p51-diary-list">
          {sel.items.map((it, k) => (
            <li key={`${it.kind}-${it.mealId}-${k}`}>
              {it.kind === "pending" ? (
                <button type="button" data-testid="p51-diary-pending" onClick={() => navigate("/plan", { state: { open: "registrar" } })} className="flex min-h-[72px] w-full items-center gap-3 rounded-[24px] border border-dashed border-border px-4 py-3 text-left">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground"><P51Icon name="add" size={20} /></span>
                  <span className="min-w-0 flex-1"><span className="block text-[17px] font-semibold text-foreground">{it.title}</span><span className="block text-[13px] text-muted-foreground">Pendente · toque para registrar</span></span>
                </button>
              ) : (
                <div className="flex min-h-[72px] items-center gap-3 rounded-[24px] border border-border bg-card px-4 py-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-diet"><P51Icon name={it.kind === "entry" ? "restaurant" : foodIconName(it.title)} size={18} /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-[17px] font-semibold text-foreground">{it.title}</span><span data-testid="p51-origin" className="block truncate text-[12px] uppercase tracking-wide text-muted-foreground">{it.origin}</span></span>
                  <span className="shrink-0 text-right"><span className="block text-[22px] font-light leading-none text-foreground">{it.kind === "skip" ? "—" : n0(it.kcal)}</span><span className="block text-[10px] font-semibold tracking-wide text-muted-foreground">KCAL</span></span>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
