import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { P51Icon } from "./icons";
import { foodIconName } from "./foodIcon";
import { COLORS, TACO_NOTICE, n0 } from "./format";
import CommiOutraSheet from "./CommiOutraSheet";
import { useDay, useMealWrites } from "./usePlan51";
import { clockText } from "@/lib/plan51/clock";
import { chosenOption } from "@/lib/plan51/dayTotals";
import { itemQty, optionKcal, optionMacros } from "@/lib/plan51/macros";

/** Tela 2: Refeição aberta. Chips das opções, itens, macros ≈ TACO, Comi outra / Comi esta → Registrado + Desfazer. */
export default function MealScreen() {
  const { mealId } = useParams();
  const navigate = useNavigate();
  const day = useDay();
  const { register, undo } = useMealWrites();
  const meal = day.plan?.meals.find((m) => m.id === mealId);
  const log = day.logs.find((l) => l.mealId === mealId);
  const registered = log && log.portion > 0 ? (log.optionIndex ?? 1) : null;
  const [picked, setPicked] = useState<number | null>(null);
  const [outraOpen, setOutraOpen] = useState(false);
  useEffect(() => { setPicked(null); }, [mealId]);

  if (day.isPending) return <div className="h-40 animate-pulse rounded-3xl bg-card" />;
  if (!day.plan || !meal) return <p className="py-10 text-center text-muted-foreground">Não encontrei essa refeição no seu plano.</p>;

  const suggested = chosenOption(meal, day.chosen).index;
  const idx = picked ?? registered ?? suggested;
  const opt = meal.options.find((o) => o.index === idx) ?? meal.options[0];
  const mm = optionMacros(opt.items);
  const kcal = Math.round(optionKcal(opt));
  // o complemento diário não conta como horário do dia
  const timed = day.plan.meals.filter((m) => !m.complement);
  const n = timed.findIndex((m) => m.id === meal.id) + 1;
  const isRegisteredOne = registered === opt.index;
  const share = mm ? { p: mm.protein_g * 4, c: mm.carb_g * 4, f: mm.fat_g * 9 } : null;
  const shareTotal = share ? share.p + share.c + share.f : 0;
  const macroRows = [
    { k: "PROT", v: mm?.protein_g, f: share && shareTotal ? share.p / shareTotal : 0, c: COLORS.protein },
    { k: "CARB", v: mm?.carb_g, f: share && shareTotal ? share.c / shareTotal : 0, c: COLORS.carb },
    { k: "GORD", v: mm?.fat_g, f: share && shareTotal ? share.f / shareTotal : 0, c: COLORS.fat },
  ];
  const toPlan = (message: string) => navigate("/plan", { state: { toast: message, link: "diario" } });
  const eat = async () => {
    await register.mutateAsync({ mealId: meal.id, optionIndex: opt.index, portion: 1 });
    toPlan(`${meal.name} registrado · ${opt.code} · ${n0(kcal)} kcal`);
  };

  return (
    <div className="flex flex-col gap-4" data-testid="p51-meal-screen">
      <header className="flex items-center gap-4">
        <button type="button" aria-label="Voltar" onClick={() => navigate("/plan")} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-border bg-card text-foreground"><P51Icon name="back" size={24} /></button>
        <div className="min-w-0">
          <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{meal.complement ? "Todo dia · sem horário" : [meal.time, `Refeição ${n} de ${timed.length}`].filter(Boolean).join(" · ")}</p>
          <h1 className="truncate font-display text-[26px] font-bold leading-tight text-foreground">{meal.name}</h1>
        </div>
      </header>

      {meal.options.length > 1 ? (
        <section>
          <p className="pb-2 text-[12px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Escolha a opção</p>
          <div role="radiogroup" aria-label="Opções da refeição" className="flex gap-2 overflow-x-auto pb-1">
            {meal.options.map((o) => {
              const on = o.index === opt.index;
              return (
                <button key={o.index} type="button" role="radio" aria-checked={on} onClick={() => setPicked(o.index)}
                  className={`flex min-h-[88px] min-w-[76px] flex-1 flex-col items-center justify-center gap-1 rounded-[20px] border bg-card ${on ? "border-brand" : "border-border"}`}>
                  <P51Icon name={foodIconName(o.items[0]?.name ?? o.textItems[0] ?? "")} size={22} className="text-diet" />
                  <span className={`text-[15px] font-bold ${on ? "text-action-text" : "text-foreground"}`}>{o.code}</span>
                  <span className="text-[13px] text-muted-foreground">{n0(optionKcal(o))}</span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="rounded-[28px] border border-border bg-card p-4" data-testid="p51-option-card">
        <div className="flex items-center gap-3 pb-3">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-muted text-diet"><P51Icon name={foodIconName(opt.items[0]?.name ?? opt.textItems[0] ?? "")} size={32} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold tracking-widest text-muted-foreground">{opt.code}</p>
            <p className="text-lg font-semibold leading-snug text-foreground">{opt.name || meal.name}</p>
          </div>
          <div className="text-right">
            <p className="text-4xl font-light leading-none text-foreground">{n0(kcal)}</p>
            <p className="text-[10px] font-semibold tracking-wide text-muted-foreground">KCAL</p>
          </div>
        </div>
        <ul className="divide-y divide-border border-t border-border">
          {(opt.items.length ? opt.items.map((i) => ({ name: i.name, qty: itemQty(i) })) : opt.textItems.map((t) => ({ name: t, qty: "" }))).map((i, k) => (
            <li key={k} className="flex min-h-14 items-center gap-3 py-2">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-diet"><P51Icon name={foodIconName(i.name)} size={18} /></span>
              <span className="min-w-0 flex-1 text-[17px] text-foreground">{i.name}</span>
              {i.qty ? <span className="shrink-0 text-[17px] text-muted-foreground">{i.qty}</span> : null}
            </li>
          ))}
        </ul>
      </section>

      {meal.notes ? <p data-testid="p51-meal-notes" className="whitespace-pre-line break-words rounded-[20px] border border-border bg-card px-4 py-3 text-[15px] text-foreground">{meal.notes}</p> : null}

      <section className="rounded-[24px] border border-border bg-card p-4" data-testid="p51-macros">
        <div className="grid grid-cols-3 gap-4">
          {macroRows.map((r) => (
            <div key={r.k}>
              <p className="text-xs text-muted-foreground">{r.k}</p>
              <p className="text-xl text-foreground">{r.v == null ? "—" : `≈ ${n0(r.v)} g`}</p>
              <div className="mt-2 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${Math.round(r.f * 100)}%`, background: r.c }} /></div>
            </div>
          ))}
        </div>
        {mm ? <p className="mt-3 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{TACO_NOTICE}</p> : null}
      </section>

      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => setOutraOpen(true)} className="min-h-14 rounded-full bg-muted text-lg font-bold text-foreground">Comi outra</button>
        {isRegisteredOne ? (
          <button type="button" disabled data-testid="p51-registered" className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-success/25 text-lg font-bold text-success"><P51Icon name="check" size={20} /> Registrado</button>
        ) : (
          <button type="button" data-testid="p51-eat" disabled={register.isPending} onClick={() => void eat().catch(() => undefined)} className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-action text-lg font-bold text-on-action disabled:opacity-60"><P51Icon name="check" size={20} /> Comi esta</button>
        )}
      </div>
      {register.isError ? <p role="alert" className="text-center text-sm text-danger">Não consegui registrar agora. Tente de novo.</p> : null}
      {log ? (
        <p data-testid="p51-undo-line" className="text-center text-[15px] text-muted-foreground">
          {log.portion > 0 ? `Registrado${log.consumedAt ? ` às ${clockText(log.consumedAt)}` : ""}` : "Você pulou esta refeição"} ·{" "}
          <button type="button" disabled={undo.isPending} onClick={() => undo.mutate(meal.id)} className="font-bold text-action-text">Desfazer</button>
        </p>
      ) : null}

      {outraOpen ? (
        <CommiOutraSheet open onOpenChange={setOutraOpen} meal={meal} excludeIndex={opt.index} onPhoto={() => navigate("/plano/foto", { state: { mealId: meal.id } })}
          onSaved={(m) => { setOutraOpen(false); toPlan(m); }} />
      ) : null}
    </div>
  );
}
