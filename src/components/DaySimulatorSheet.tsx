import { useId, useState } from "react";
import { MsIcon } from "@/components/icons";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useMyNutritionSimulation } from "@/hooks/useNutritionSim";
import {
  EMPTY_SELECTION, ESTIMATE_BADGE, NOT_INCLUDED, REASON_TEXT, SIM_INTRO, gramsText, kcalText, macroDiffText, missingText, optionKcalText, rangeText, targetMessage, withOptional, withOption,
  type SimMeal, type SimSelection, type Simulation,
} from "@/lib/nutritionSim";

const WRAP = "[overflow-wrap:anywhere]";

function Summary({ sim }: { sim: Simulation }) {
  const t = sim.total!; const v = sim.vs_target!; const tg = sim.target!;
  const rows = [{ label: "Proteína", value: t.protein_g, target: tg.protein_g, diff: v.protein_g_diff }, { label: "Carboidrato", value: t.carb_g, target: tg.carb_g, diff: v.carb_g_diff }, { label: "Gordura", value: t.fat_g, target: tg.fat_g, diff: v.fat_g_diff }];
  const missing = missingText(t);
  return (
    <section aria-label="Total do dia" className="rounded-xl border border-border bg-muted/30 p-3" data-testid="sim-summary">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <p className="font-display text-2xl font-bold text-foreground" data-testid="sim-total-kcal">{kcalText(t.kcal)}</p>
        <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary" data-testid="sim-estimated">{ESTIMATE_BADGE}</span>
      </div>
      {t.kcal_with_margin != null ? (
        <p className="mt-1 text-xs text-muted-foreground" data-testid="sim-margin">
          Com a margem de preparo de {sim.margin!.kcal} kcal (óleo, temperos e sobras): até ≈ {Math.round(t.kcal_with_margin).toLocaleString("pt-BR")} kcal.
        </p>
      ) : null}
      <ul className="mt-2 grid grid-cols-1 gap-1 text-xs">
        {rows.map((r) => (
          <li key={r.label} data-testid={`sim-${r.label}`}><span className="font-semibold text-foreground">{r.label}:</span> {gramsText(r.value)}
            {r.target != null ? <span className="text-muted-foreground"> · meta {r.target} g{macroDiffText(r.diff) ? ` (${macroDiffText(r.diff)})` : ""}</span> : null}</li>
        ))}
      </ul>
      <p className="mt-2 flex items-start gap-2 text-xs text-foreground" data-testid="sim-target-message"><MsIcon name="target" size={16} className="mt-0.5 shrink-0 text-primary" /><span className={WRAP}>{targetMessage(sim)}</span></p>
      {missing ? <p role="status" className={`mt-2 flex items-start gap-2 text-xs text-muted-foreground ${WRAP}`} data-testid="sim-missing"><MsIcon name="info" size={16} className="mt-0.5 shrink-0" />{missing}</p> : null}
    </section>
  );
}

function Meal({ meal, sel, onPick, onOptional }: { meal: SimMeal; sel: SimSelection; onPick: (i: number) => void; onOptional: (id: string, on: boolean) => void }) {
  const current = meal.options.find((o) => o.index === meal.selected);
  const range = rangeText(meal.range_kcal);
  return (
    <div className="rounded-xl bg-card p-3" data-testid={`sim-meal-${meal.meal_id}`}>
      <p className="text-sm font-semibold text-foreground">{meal.time ? <span className="mr-1 text-xs font-normal text-muted-foreground">{meal.time}</span> : null}{meal.name ?? "Refeição"}</p>
      {range ? <p className="text-[11px] text-muted-foreground" data-testid="sim-range">Entre as opções: {range}</p> : null}
      <div role="radiogroup" aria-label={`Opção de ${meal.name ?? "refeição"}`} className="mt-2 flex flex-col gap-2">
        {meal.options.map((o) => {
          const on = o.index === meal.selected;
          return (
            <button key={o.index} type="button" role="radio" aria-checked={on} onClick={() => onPick(o.index)} className={`min-h-11 rounded-xl border p-2.5 text-left ${on ? "border-primary bg-primary/10" : "border-border bg-muted/30"}`}>
              <span className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-foreground">Opção {o.index}</span><span className="text-[11px] text-muted-foreground">{optionKcalText(o)}</span></span>
              <span className={`mt-0.5 block text-[11px] text-muted-foreground ${WRAP}`}>{(o.items.length ? o.items.map((i) => i.name) : o.text_items).join(" · ")}</span>
            </button>
          );
        })}
        {meal.can_skip ? (
          <button type="button" role="radio" aria-checked={meal.selected === 0} onClick={() => onPick(0)} className={`min-h-11 rounded-xl border p-2.5 text-left text-xs font-semibold text-foreground ${meal.selected === 0 ? "border-primary bg-primary/10" : "border-border bg-muted/30"}`}>{NOT_INCLUDED}</button>
        ) : null}
      </div>
      {current && current.items.length > 0 ? (
        <ul className="mt-2 space-y-1 text-[11px]" data-testid={`sim-items-${meal.meal_id}`}>
          {current.items.map((i) => (
            <li key={i.id} className="flex flex-wrap items-baseline justify-between gap-x-2" data-testid={`sim-item-${i.name}`}>
              <span className={`min-w-0 ${WRAP}`}>
                {i.optional ? <input type="checkbox" className="mr-1 h-4 w-4 align-middle" aria-label={`Incluir ${i.name}`} checked={sel.optional.includes(i.id)} onChange={(e) => onOptional(i.id, e.target.checked)} /> : null}
                {i.name}{i.quantity != null ? ` · ${String(i.quantity).replace(".", ",")} ${i.unit ?? ""}` : ""}{i.optional ? " (opcional)" : ""}
              </span>
              {i.optional && !sel.optional.includes(i.id) ? <span className="text-muted-foreground">não incluído</span> : i.counted ? <span className="font-semibold text-foreground">{kcalText(i.kcal)}</span> : <span className="text-muted-foreground">{REASON_TEXT[i.reason!]}</span>}
            </li>
          ))}
        </ul>
      ) : current ? <p className="mt-2 text-[11px] text-muted-foreground">Esta opção ainda está sem informação nutricional e fica fora do total.</p> : null}
    </div>
  );
}

/** "Simular meu dia": uma opção por refeição do plano, total do dia estimado, margem de preparo e meta. Só leitura: não altera o plano. */
export default function DaySimulatorSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [sel, setSel] = useState<SimSelection>(EMPTY_SELECTION);
  const { data, isError, isLoading, refetch } = useMyNutritionSimulation(sel, open);
  const descId = useId();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" aria-describedby={descId} className="bg-background border-border rounded-t-3xl max-w-[430px] mx-auto h-[92dvh] overflow-y-auto px-4 pb-8">
        <SheetTitle className="font-display text-base text-foreground flex items-center gap-2"><MsIcon name="restaurant" size={20} className="text-primary" /> Simular meu dia</SheetTitle>
        <SheetDescription id={descId} className="text-xs">{SIM_INTRO}</SheetDescription>
        <div className="mt-3 flex flex-col gap-3">
          {isLoading ? <p className="text-xs text-muted-foreground">Calculando…</p> : null}
          {isError ? <p role="alert" className="text-xs text-red-400">Não foi possível calcular agora. <button type="button" className="font-semibold text-primary" onClick={() => refetch()}>Tentar de novo</button></p> : null}
          {data && !data.has_plan ? <p className="text-xs text-muted-foreground">Você ainda não tem plano alimentar para simular.</p> : null}
          {data && data.has_plan && data.total && data.vs_target && data.meals ? (
            <>
              <Summary sim={data} />
              {data.meals.map((m) => <Meal key={m.meal_id} meal={m} sel={sel} onPick={(i) => setSel((s) => withOption(s, m.meal_id, i))} onOptional={(id, on) => setSel((s) => withOptional(s, id, on))} />)}
              <p className="text-[11px] text-muted-foreground" data-testid="sim-notice">{data.notice}</p>
            </>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
