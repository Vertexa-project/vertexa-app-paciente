import { P51Icon } from "./icons";
import { foodIconName } from "./foodIcon";
import { n0 } from "./format";
import { mealStatus } from "@/lib/plan51/mealStatus";
import { chosenOption, type Chosen } from "@/lib/plan51/dayTotals";
import type { EntryRow, LogRow, Plan51, PlanMeal } from "@/lib/plan51/types";

/** Tela 1: Refeições de hoje. ✓ verde feita, círculo tracejado pendente, borda laranja na refeição da hora atual. */
export default function MealList({ plan, logs, entries, chosen, currentId, onOpen }: {
  plan: Plan51; logs: LogRow[]; entries: EntryRow[]; chosen: Chosen; currentId: string | undefined; onOpen: (m: PlanMeal) => void;
}) {
  return (
    <ul className="flex flex-col gap-3" data-testid="p51-meals">
      {plan.meals.map((m) => {
        const st = mealStatus(plan, m, logs, entries, chosen);
        const opt = chosenOption(m, chosen);
        const icons = (opt?.items.length ? opt.items.map((i) => i.name) : opt?.textItems ?? []).slice(0, 3);
        return (
          <li key={m.id}>
            <button type="button" data-testid={`p51-meal-${m.id}`} data-state={st.state} data-current={m.id === currentId ? "1" : "0"} onClick={() => onOpen(m)}
              className={`flex min-h-[72px] w-full items-center gap-3 rounded-[26px] border bg-card px-4 py-3 text-left ${m.id === currentId ? "border-brand" : "border-border"}`}>
              <span className="flex shrink-0 -space-x-2" aria-hidden>
                {icons.map((n, i) => (
                  <span key={i} className="flex h-8 w-8 items-center justify-center rounded-full border border-card bg-muted text-diet"><P51Icon name={foodIconName(n)} size={18} /></span>
                ))}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-semibold leading-tight text-foreground">{m.name}</span>
                <span className="block truncate text-[13px] text-muted-foreground">{[m.complement ? "Sem horário" : m.time, st.code].filter(Boolean).join(" · ")}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-[22px] font-light leading-none text-foreground">{st.state === "skipped" ? "—" : `${st.approx ? "≈" : ""}${n0(st.kcal)}`}</span>
                <span className="block text-[10px] font-semibold tracking-wide text-muted-foreground">KCAL</span>
              </span>
              {st.state === "done" ? (
                <span aria-label="Feita" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-success text-on-action"><P51Icon name="check" size={20} /></span>
              ) : (
                <span aria-label={st.state === "skipped" ? "Pulada" : "Pendente"} className="h-9 w-9 shrink-0 rounded-full border-2 border-dashed border-muted-foreground/50" />
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
