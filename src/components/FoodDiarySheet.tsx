import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MsIcon } from "@/components/icons";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { deleteFoodEntry, getFoodPhotoUrl, getMyFoodDiary } from "@/lib/api/foodLog";
import {
  EMPTY_DAY, FOOD_DIARY_KEY, SOURCE_NOTE, dayChip, dayKey, dayStatus, dayTitle, gramsText, kcalText, lastDays, slotLabel, statusMessage,
  type DiaryDay, type DiaryEntry, type FoodDiary,
} from "@/lib/foodLog";

const WRAP = "[overflow-wrap:anywhere]";
const DAYS_SHOWN = 14;
const BAR: Record<string, string> = { dentro: "bg-success", abaixo: "bg-primary", acima: "bg-red-400", sem_meta: "bg-muted-foreground/40" };

function Photo({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null | undefined>(undefined);
  useEffect(() => { let on = true; void getFoodPhotoUrl(path).then((u) => { if (on) setUrl(u); }); return () => { on = false; }; }, [path]);
  if (url === undefined) return <div className="h-24 w-full animate-pulse rounded-xl bg-muted/40" aria-hidden />;
  if (url === null) return <p className="text-[11px] text-muted-foreground">Não foi possível abrir a foto agora.</p>;
  return <img src={url} alt="Foto do prato" loading="lazy" className="max-h-40 w-full rounded-xl object-cover" />;
}

function Summary({ day, target }: { day: DiaryDay; target: FoodDiary["target"] }) {
  const goal = target?.kcal ?? null;
  const status = dayStatus(day.total.kcal, goal);
  const pct = goal ? Math.min(100, Math.round((day.total.kcal / goal) * 100)) : 0;
  const rows = [{ label: "Proteína", v: day.total.protein_g, t: target?.protein_g }, { label: "Carboidrato", v: day.total.carb_g, t: target?.carb_g }, { label: "Gordura", v: day.total.fat_g, t: target?.fat_g }];
  return (
    <section aria-label="Total do dia" className="rounded-xl border border-border bg-muted/30 p-3" data-testid="diary-summary">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <p className="font-display text-2xl font-bold text-foreground" data-testid="diary-total">{kcalText(day.total.kcal)}</p>
        {goal ? <span className="text-xs text-muted-foreground">meta {goal.toLocaleString("pt-BR")} kcal</span> : null}
      </div>
      {goal ? <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden><div className={`h-full ${BAR[status]}`} style={{ width: `${pct}%` }} /></div> : null}
      <p className={`mt-2 flex items-start gap-2 text-xs text-foreground ${WRAP}`} data-testid="diary-status"><MsIcon name="target" size={16} className="mt-0.5 shrink-0 text-primary" /><span>{statusMessage(day.total.kcal, goal)}</span></p>
      <p className="mt-2 text-xs text-muted-foreground" data-testid="diary-split">Plano seguido: {kcalText(day.plan.kcal)} ({day.plan.meals_done} {day.plan.meals_done === 1 ? "refeição" : "refeições"}) · Registros livres: {kcalText(day.free.kcal)} ({day.free.count})</p>
      <ul className="mt-2 grid grid-cols-1 gap-1 text-xs">
        {rows.map((r) => <li key={r.label}><span className="font-semibold text-foreground">{r.label}:</span> {gramsText(r.v)}{r.t != null ? <span className="text-muted-foreground"> · meta {r.t} g</span> : null}</li>)}
      </ul>
      {day.plan.incomplete_meals > 0 ? <p role="status" className={`mt-2 flex items-start gap-2 text-[11px] text-muted-foreground ${WRAP}`}><MsIcon name="info" size={14} className="mt-0.5 shrink-0" />Algumas refeições do plano estão sem valores completos: o total pode estar menor que o real.</p> : null}
    </section>
  );
}

function Entry({ e, onEdit, onDelete }: { e: DiaryEntry; onEdit: () => void; onDelete: () => void }) {
  const note = SOURCE_NOTE[e.source];
  return (
    <li className="rounded-xl bg-card p-3" data-testid="diary-entry">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <p className="text-sm font-semibold text-foreground">{e.eaten_time ? <span className="mr-1 text-xs font-normal text-muted-foreground">{e.eaten_time.slice(0, 5)}</span> : null}{slotLabel(e.meal_slot)}</p>
        <p className="text-sm font-semibold text-foreground">{kcalText(e.kcal)}</p>
      </div>
      {e.note ? <p className={`mt-1 text-xs text-muted-foreground ${WRAP}`}>“{e.note}”</p> : null}
      {e.items.length > 0 ? (
        <ul className="mt-1 space-y-0.5 text-[11px] text-muted-foreground">
          {e.items.map((i, k) => <li key={k} className={`flex flex-wrap justify-between gap-x-2 ${WRAP}`}><span>{i.name}{i.quantity_text ? ` · ${i.quantity_text}` : ""}</span><span>{kcalText(i.kcal)}</span></li>)}
        </ul>
      ) : null}
      {e.photo_path ? <div className="mt-2"><Photo path={e.photo_path} /></div> : null}
      {note ? <p className="mt-1 text-[11px] text-muted-foreground">{note}</p> : null}
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" onClick={onEdit} className="min-h-11 rounded-xl border border-border text-xs font-semibold text-foreground">Editar</button>
        <button type="button" onClick={onDelete} className="min-h-11 rounded-xl border border-red-400/50 text-xs font-semibold text-red-400">Excluir</button>
      </div>
    </li>
  );
}

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onRegister: (day: string) => void;
  onEdit: (entry: DiaryEntry, day: string) => void;
}

/** "Meu diário": o dia escolhido com o plano seguido + o que registrei, contra a meta da nutricionista, e os dias anteriores. Editar e excluir (com confirmação). */
export default function FoodDiarySheet({ open, onOpenChange, onRegister, onEdit }: Props) {
  const qc = useQueryClient();
  const days = lastDays(DAYS_SHOWN);
  const today = dayKey(new Date());
  const [selected, setSelected] = useState(today);
  const [pendingDelete, setPendingDelete] = useState<DiaryEntry | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const from = days[days.length - 1];
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: [...FOOD_DIARY_KEY, from, today], queryFn: () => getMyFoodDiary(from, today), enabled: open, staleTime: 15_000, retry: 1 });
  const del = useMutation({
    mutationFn: (e: DiaryEntry) => deleteFoodEntry(e),
    onSuccess: () => { setPendingDelete(null); setDeleteError(null); void qc.invalidateQueries({ queryKey: FOOD_DIARY_KEY }); },
    onError: () => setDeleteError("Não consegui excluir. Tente de novo."),
  });
  const byDay = new Map((data?.days ?? []).map((d) => [d.day, d]));
  const day = byDay.get(selected) ?? EMPTY_DAY(selected);
  const empty = day.plan.meals_done === 0 && day.entries.length === 0;
  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" aria-describedby="food-diary-desc" className="bg-background border-border rounded-t-3xl max-w-[430px] mx-auto h-[92dvh] overflow-y-auto px-4 pb-8">
          <SheetTitle className="font-display text-base text-foreground flex items-center gap-2"><MsIcon name="restaurant" size={20} className="text-primary" /> Meu diário alimentar</SheetTitle>
          <SheetDescription id="food-diary-desc" className="text-xs">O que você comeu: refeições do plano que marcou mais o que registrou, contra a meta da sua nutricionista.</SheetDescription>
          <div className="mt-3 flex flex-col gap-3">
            <div role="group" aria-label="Escolher o dia" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {days.map((k) => {
                const c = dayChip(k); const d = byDay.get(k); const on = k === selected;
                return (
                  <button key={k} type="button" aria-pressed={on} aria-label={dayTitle(k)} onClick={() => setSelected(k)} className={`flex min-h-14 min-w-12 shrink-0 flex-col items-center justify-center rounded-xl border px-2 text-xs font-semibold ${on ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground"}`}>
                    <span className="text-[10px] font-normal uppercase">{c.weekday}</span><span>{c.day}</span>
                    <span className={`mt-0.5 h-1.5 w-1.5 rounded-full ${d ? "bg-primary" : "bg-transparent"}`} aria-hidden />
                  </button>
                );
              })}
            </div>
            <p className="text-sm font-semibold capitalize text-foreground" data-testid="diary-day-title">{dayTitle(selected)}</p>
            {isLoading ? <p className="text-xs text-muted-foreground">Carregando…</p> : null}
            {isError ? <p role="alert" className="text-xs text-red-400">Não foi possível carregar o diário. <button type="button" className="font-semibold text-primary" onClick={() => refetch()}>Tentar de novo</button></p> : null}
            {data ? (
              <>
                <Summary day={day} target={data.target} />
                {empty ? <p className="text-xs text-muted-foreground" data-testid="diary-empty">Nada registrado neste dia ainda.</p> : null}
                {day.plan.meals.length > 0 ? (
                  <div>
                    <p className="text-xs font-semibold text-foreground">Refeições do plano que você marcou</p>
                    <ul className="mt-1 space-y-1">
                      {day.plan.meals.map((m) => <li key={m.meal_id} className={`flex flex-wrap justify-between gap-x-2 text-xs ${WRAP}`}><span>{m.time ? `${m.time} · ` : ""}{m.name ?? "Refeição"}{m.option > 1 ? ` (opção ${m.option})` : ""}</span><span className="text-muted-foreground">{m.kcal != null ? kcalText(m.kcal) : "sem calorias"}</span></li>)}
                    </ul>
                  </div>
                ) : null}
                {day.entries.length > 0 ? (
                  <div>
                    <p className="text-xs font-semibold text-foreground">O que você registrou</p>
                    <ul className="mt-1 flex flex-col gap-2">{day.entries.map((e) => <Entry key={e.id} e={e} onEdit={() => onEdit(e, selected)} onDelete={() => { setDeleteError(null); setPendingDelete(e); }} />)}</ul>
                  </div>
                ) : null}
                <p className="text-[11px] text-muted-foreground" data-testid="diary-notice">{data.notice}</p>
              </>
            ) : null}
            <button type="button" onClick={() => onRegister(selected)} className="min-h-12 w-full rounded-xl gradient-orange text-sm font-semibold text-primary-foreground" data-testid="diary-register">Registrar o que comi{selected === today ? "" : " neste dia"}</button>
          </div>
        </SheetContent>
      </Sheet>
      <AlertDialog open={pendingDelete != null} onOpenChange={(o) => { if (!o) setPendingDelete(null); }}>
        <AlertDialogContent className="max-w-[360px]">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir este registro?</AlertDialogTitle>
            <AlertDialogDescription>{pendingDelete ? `${slotLabel(pendingDelete.meal_slot)} · ${kcalText(pendingDelete.kcal)}. ` : ""}Ele sai do seu diário e não dá para desfazer.</AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError ? <p role="alert" className="text-xs text-red-400">{deleteError}</p> : null}
          <AlertDialogFooter>
            <AlertDialogCancel>Manter</AlertDialogCancel>
            <AlertDialogAction onClick={(ev) => { ev.preventDefault(); if (pendingDelete) del.mutate(pendingDelete); }} disabled={del.isPending}>{del.isPending ? "Excluindo…" : "Excluir"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
