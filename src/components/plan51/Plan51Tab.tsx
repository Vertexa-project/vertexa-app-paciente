import { mealStatus } from "@/lib/plan51/mealStatus";
import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import DayCard from "./DayCard";
import MealList from "./MealList";
import NoPlan from "./NoPlan";
import RegisterSheet from "./RegisterSheet";
import CommiOutraSheet from "./CommiOutraSheet";
import Toast from "./Toast";
import { P51Icon } from "./icons";
import { useDay } from "./usePlan51";
import { currentMeal } from "@/lib/plan51/clock";
import { chosenOption } from "@/lib/plan51/dayTotals";

/** Aviso e pedidos vindos de outras telas (frente da foto): { toast, link: 'diario' } ou { open: 'comi-outra' | 'registrar' }. */
interface NavState { toast?: string; link?: "diario"; open?: "comi-outra" | "registrar" }

/** Aba Alimentar do Meu Plano: Tela 1 (Plano do dia), escolha do Registrar, Tela 3 e estado sem plano. */
export default function Plan51Tab() {
  const day = useDay();
  const navigate = useNavigate();
  const location = useLocation();
  const [registerOpen, setRegisterOpen] = useState(false);
  const [outraOpen, setOutraOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; link: boolean } | null>(null);

  useEffect(() => {
    const s = location.state as NavState | null;
    if (!s || (!s.toast && !s.open)) return;
    if (s.toast) setToast({ message: s.toast, link: s.link === "diario" });
    if (s.open === "comi-outra") setOutraOpen(true);
    if (s.open === "registrar") setRegisterOpen(true);
    navigate(location.pathname, { replace: true, state: null }); // não repetir ao recarregar
  }, [location.state, location.pathname, navigate]);
  const clearToast = useCallback(() => setToast(null), []);

  if (day.isPending) return <div className="flex flex-col gap-3">{[0, 1, 2].map((i) => <div key={i} className="h-[104px] animate-pulse rounded-3xl bg-card" />)}</div>;
  if (day.isError && !day.plan) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-danger/30 bg-card p-5 text-center">
        <p className="text-sm text-danger">Não foi possível carregar seu plano alimentar.</p>
        <button type="button" onClick={() => void day.refetch()} className="min-h-11 text-sm font-semibold text-action-text">Tentar novamente</button>
      </div>
    );
  }
  if (!day.plan || !day.total || !day.eaten || !day.goals || !day.rem) return <NoPlan />;

  const cur = currentMeal(day.plan.meals, new Date());
  // Foto: a refeição da hora; se ela já foi registrada, a próxima pendente.
  const plan = day.plan;
  const ms = plan.meals;
  const pending = (m: (typeof ms)[number]) => mealStatus(plan, m, day.logs, day.entries, day.chosen).state === "pending";
  const ci = cur ? ms.findIndex((m) => m.id === cur.id) : 0;
  const photoMeal = cur && !pending(cur) ? ([...ms.slice(ci + 1), ...ms.slice(0, ci)].find(pending) ?? cur) : cur;
  const toPhoto = () => navigate("/plano/foto", { state: { mealId: photoMeal?.id } });
  return (
    <div className="flex flex-col gap-3 pb-24" data-testid="p51-day">
      <DayCard total={day.total.kcal} fromTarget={day.total.fromTarget} eaten={day.eaten} rem={day.rem} goals={day.goals} />
      <div className="mt-1 grid grid-cols-2 gap-3">
        <button type="button" data-testid="p51-register" onClick={() => setRegisterOpen(true)} className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-action text-lg font-bold text-on-action"><P51Icon name="camera" size={22} /> Registrar</button>
        <button type="button" data-testid="p51-diary" onClick={() => navigate("/plan/diario")} className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-muted text-lg font-bold text-foreground"><P51Icon name="restaurant" size={22} /> Meu diário</button>
      </div>
      <div className="mt-2 flex items-center justify-between">
        <h2 className="text-[12px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Refeições de hoje</h2>
        <button type="button" data-testid="p51-planner" onClick={() => navigate("/plan/planejar")} className="flex min-h-11 items-center gap-1 rounded-full bg-brand/15 px-4 text-[15px] font-bold text-action-text">Planejar meu dia <P51Icon name="chevron" size={18} /></button>
      </div>
      <MealList plan={day.plan} logs={day.logs} entries={day.entries} chosen={day.chosen} currentId={cur?.id} onOpen={(m) => navigate(`/plan/refeicao/${m.id}`)} />
      {day.plan.notes ? (
        <section className="rounded-[20px] border border-border bg-card px-4 py-3" data-testid="p51-plan-notes">
          <h2 className="text-[12px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Observações do plano</h2>
          <p className="mt-1 whitespace-pre-line break-words text-[15px] text-foreground">{day.plan.notes}</p>
        </section>
      ) : null}

      <RegisterSheet open={registerOpen} onOpenChange={setRegisterOpen}
        onPlan={() => { setRegisterOpen(false); if (cur) navigate(`/plan/refeicao/${cur.id}`); }}
        onPhoto={() => { setRegisterOpen(false); toPhoto(); }}
        onWrite={() => { setRegisterOpen(false); setOutraOpen(true); }} />
      {outraOpen && cur ? (
        <CommiOutraSheet open onOpenChange={setOutraOpen} meal={cur} excludeIndex={chosenOption(cur, day.chosen).index} onPhoto={() => { setOutraOpen(false); toPhoto(); }}
          onSaved={(m) => { setOutraOpen(false); setToast({ message: m, link: true }); }} />
      ) : null}
      {toast ? <Toast message={toast.message} actionLabel={toast.link ? "Ver no diário" : undefined} onAction={() => navigate("/plan/diario")} onDone={clearToast} /> : null}
    </div>
  );
}
