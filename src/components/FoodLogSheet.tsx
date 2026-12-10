import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { MsIcon } from "@/components/icons";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { FoodLogError, estimateFood, removeFoodPhoto, saveFoodEntry, uploadFoodPhoto } from "@/lib/api/foodLog";
import {
  MAX_NOTE, SLOTS, blankDraft, checkDraft, dayKey, defaultSlot, draftTotal, kcalText, gramsText, toDraft,
  type DiaryEntry, type DraftItem, type EntrySource, type MealSlot,
} from "@/lib/foodLog";

const WRAP = "[overflow-wrap:anywhere]";
const FIELD = "min-h-11 w-full min-w-0 rounded-xl border border-border bg-muted/30 px-3 text-base text-foreground";

export interface PlanMealLite { id: string; name: string; time: string; done: boolean }
interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  /** Registro a corrigir (modo editar). Sem ele, é um registro novo. */
  entry?: (DiaryEntry & { eaten_on: string }) | null;
  /** Dia do registro novo (yyyy-mm-dd). Padrão: hoje. */
  day?: string;
  meals: PlanMealLite[];
  onToggleMeal: (mealId: string, on: boolean) => void;
  onOpenOptions: (mealId: string) => void;
  onSaved: () => void;
}

function Body({ onOpenChange, entry, day, meals, onToggleMeal, onOpenOptions, onSaved }: Omit<Props, "open">) {
  const now = new Date();
  const today = dayKey(now);
  const seq = useRef(0);
  const nextKey = () => `i${++seq.current}`;
  const editing = Boolean(entry);
  const [tab, setTab] = useState<"livre" | "plano">("livre");
  const [step, setStep] = useState<"form" | "review">(editing ? "review" : "form");
  const [text, setText] = useState(entry?.note ?? "");
  const [slot, setSlot] = useState<MealSlot>(entry?.meal_slot ?? defaultSlot(now.getHours()));
  const [time, setTime] = useState(entry?.eaten_time?.slice(0, 5) ?? `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`);
  const [date, setDate] = useState(entry?.eaten_on ?? day ?? today);
  const [photo, setPhoto] = useState<{ file: File; preview: string } | null>(null);
  const [photoPath, setPhotoPath] = useState<string | null>(entry?.photo_path ?? null);
  const [items, setItems] = useState<DraftItem[]>(() => (entry ? entry.items.map((i) => toDraft(i, nextKey())) : []));
  const [notice, setNotice] = useState<string | null>(null);
  const [source, setSource] = useState<EntrySource>(entry?.source ?? "manual");
  const [error, setError] = useState<string | null>(null);
  const [badKey, setBadKey] = useState<string | undefined>();
  const saved = useRef(false);
  const ownPhoto = useRef<string | null>(null); // foto enviada nesta sessão (apagada se a pessoa desistir)

  const close = () => {
    if (!saved.current && ownPhoto.current) void removeFoodPhoto(ownPhoto.current);
    onOpenChange(false);
  };

  const estimate = useMutation({
    mutationFn: async () => {
      let path = photoPath;
      if (photo && !path) { path = await uploadFoodPhoto(photo.file); ownPhoto.current = path; setPhotoPath(path); }
      return estimateFood({ text: text.trim(), photoPath: path });
    },
    onSuccess: (r) => {
      setItems(r.items.map((i) => toDraft(i, nextKey())));
      setNotice(r.notice);
      setSource(r.mode === "openai" ? "ia" : "estimativa_exemplo");
      setError(null);
      setStep("review");
    },
    onError: (e) => setError(e instanceof FoodLogError ? e.message : "Não consegui estimar agora. Você pode preencher os valores você mesmo."),
  });

  const save = useMutation({
    mutationFn: async () => {
      const c = checkDraft(items);
      if ("message" in c) { setBadKey(c.itemKey); throw new FoodLogError(c.message); }
      await saveFoodEntry({
        id: entry?.id, eaten_on: date, eaten_time: time || null, meal_slot: slot, note: text.trim().slice(0, MAX_NOTE) || null,
        photo_path: photoPath, items: c.items, total: c.total, source,
      });
    },
    onSuccess: () => { saved.current = true; onSaved(); onOpenChange(false); },
    onError: (e) => setError(e instanceof FoodLogError ? e.message : "Não consegui salvar. Tente de novo."),
  });

  const pickPhoto = (f: File | null) => {
    if (!f) return;
    if (photo) URL.revokeObjectURL(photo.preview);
    setPhoto({ file: f, preview: URL.createObjectURL(f) });
    setPhotoPath(null);
    setError(null);
  };
  const canEstimate = (text.trim().length > 0 || photo != null) && !estimate.isPending;
  // Ao mexer num campo, o aviso do salvar anterior sai: senão "parece alto demais" fica na tela depois de corrigido.
  const patch = (key: string, p: Partial<DraftItem>) => { setItems((l) => l.map((i) => (i.key === key ? { ...i, ...p } : i))); setError(null); setBadKey(undefined); };
  const total = draftTotal(items);

  return (
    <div className="mt-3 flex flex-col gap-3">
      {!editing && meals.length > 0 ? (
        <div role="tablist" aria-label="Como registrar" className="grid grid-cols-2 gap-2">
          {([["livre", "Escrever ou foto"], ["plano", "Comi o do plano"]] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`min-h-11 rounded-xl border px-2 text-sm font-semibold ${tab === id ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground"}`}>{label}</button>
          ))}
        </div>
      ) : null}

      {tab === "plano" && !editing ? (
        <div className="flex flex-col gap-2" data-testid="food-plan-meals">
          <p className="text-xs text-muted-foreground">Marque as refeições do seu plano que você comeu hoje. Elas entram no seu diário com os valores do plano.</p>
          {meals.map((m) => (
            <div key={m.id} className="flex flex-col gap-2 rounded-xl bg-card p-3">
              <p className={`text-sm font-semibold text-foreground ${WRAP}`}><span className="mr-1 text-xs font-normal text-muted-foreground">{m.time}</span>{m.name}</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" aria-pressed={m.done} onClick={() => onToggleMeal(m.id, !m.done)} className={`min-h-11 rounded-xl border px-2 text-sm font-semibold ${m.done ? "border-success bg-success/15 text-foreground" : "border-primary/40 bg-primary/10 text-primary"}`}>{m.done ? "✓ Comi (desmarcar)" : "Comi esta refeição"}</button>
                <button type="button" onClick={() => onOpenOptions(m.id)} className="min-h-11 rounded-xl border border-border px-2 text-sm font-semibold text-foreground">Comi outra opção</button>
              </div>
            </div>
          ))}
        </div>
      ) : step === "form" ? (
        <>
          <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">O que você comeu?
            <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, MAX_NOTE))} rows={3} placeholder="Ex.: 2 fatias de pizza de calabresa e 1 lata de coca" className={`${FIELD} py-2 font-normal`} data-testid="food-text" />
          </label>
          <div className="flex flex-col gap-2">
            <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-primary/50 bg-primary/5 px-3 text-sm font-semibold text-primary">
              <MsIcon name="photo_camera" size={20} /> {photo ? "Trocar a foto do prato" : "Tirar ou escolher foto do prato"}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" data-testid="food-photo-input" onChange={(e) => { pickPhoto(e.target.files?.[0] ?? null); e.target.value = ""; }} />
            </label>
            {photo ? <img src={photo.preview} alt="Foto do prato escolhida" className="max-h-48 w-full rounded-xl object-cover" /> : null}
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-xs font-semibold text-foreground">Qual refeição?</legend>
            <div role="radiogroup" aria-label="Refeição" className="flex flex-wrap gap-2">
              {SLOTS.map((s) => <button key={s.id} type="button" role="radio" aria-checked={slot === s.id} onClick={() => setSlot(s.id)} className={`min-h-11 rounded-xl border px-3 text-xs font-semibold ${slot === s.id ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground"}`}>{s.label}</button>)}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-foreground">Dia<input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value || today)} className={`${FIELD} font-normal`} aria-label="Dia da refeição" /></label>
            <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-foreground">Horário<input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={`${FIELD} font-normal`} aria-label="Horário da refeição" /></label>
          </div>
          {error ? <p role="alert" className={`text-xs text-red-400 ${WRAP}`}>{error}</p> : null}
          <button type="button" disabled={!canEstimate} onClick={() => estimate.mutate()} className="min-h-12 w-full rounded-xl gradient-orange text-sm font-semibold text-primary-foreground disabled:opacity-50" data-testid="food-estimate">{estimate.isPending ? "Estimando…" : "Estimar calorias"}</button>
          <button type="button" onClick={() => { setItems([blankDraft(nextKey())]); setSource("manual"); setNotice(null); setError(null); setStep("review"); }} className="min-h-11 w-full text-sm font-semibold text-primary" data-testid="food-manual">Prefiro preencher os valores eu mesmo</button>
        </>
      ) : (
        <>
          {notice ? <p role="status" className={`flex items-start gap-2 rounded-xl bg-primary/10 p-3 text-xs text-foreground ${WRAP}`} data-testid="food-notice"><MsIcon name="info" size={16} className="mt-0.5 shrink-0 text-primary" />{notice}</p> : null}
          {editing ? (
            <label className="flex flex-col gap-1 text-xs font-semibold text-foreground">O que você escreveu
              <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, MAX_NOTE))} rows={2} className={`${FIELD} py-2 font-normal`} />
            </label>
          ) : null}
          <p className="text-xs text-muted-foreground">Confira e corrija o que precisar. Os valores são aproximados.</p>
          <ul className="flex flex-col gap-3" data-testid="food-items">
            {items.map((i, idx) => (
              <li key={i.key} className={`rounded-xl border p-3 ${badKey === i.key ? "border-red-400" : i.uncertain ? "border-primary/60" : "border-border"} bg-card`} data-testid="food-item">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-muted-foreground">Alimento {idx + 1}{i.uncertain ? " · confira este" : ""}</p>
                  <button type="button" onClick={() => setItems((l) => l.filter((x) => x.key !== i.key))} className="min-h-11 px-2 text-xs font-semibold text-red-400" aria-label={`Remover alimento ${idx + 1}`}>Remover</button>
                </div>
                <div className="mt-1 flex flex-col gap-2">
                  <input aria-label={`Nome do alimento ${idx + 1}`} value={i.name} maxLength={80} onChange={(e) => patch(i.key, { name: e.target.value })} placeholder="Nome (ex.: Arroz)" className={FIELD} />
                  <input aria-label={`Quantidade do alimento ${idx + 1}`} value={i.quantity_text} maxLength={60} onChange={(e) => patch(i.key, { quantity_text: e.target.value })} placeholder="Quantidade (ex.: 2 fatias)" className={FIELD} />
                  <div className="grid grid-cols-2 gap-2">
                    {([["kcal", "Calorias (kcal)"], ["protein_g", "Proteína (g)"], ["carb_g", "Carboidrato (g)"], ["fat_g", "Gordura (g)"]] as const).map(([k, label]) => (
                      <label key={k} className="flex min-w-0 flex-col gap-1 text-[11px] font-semibold text-muted-foreground">{label}
                        <input inputMode="decimal" value={i[k]} onChange={(e) => patch(i.key, { [k]: e.target.value })} className={`${FIELD} font-normal`} />
                      </label>
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <button type="button" disabled={items.length >= 30} onClick={() => setItems((l) => [...l, blankDraft(nextKey())])} className="min-h-11 rounded-xl border border-dashed border-border text-sm font-semibold text-foreground">+ Adicionar alimento</button>
          <section aria-label="Total do registro" className="rounded-xl border border-border bg-muted/30 p-3" data-testid="food-total">
            <p className="font-display text-xl font-bold text-foreground">{kcalText(total.kcal)}</p>
            <p className="text-xs text-muted-foreground">Proteína {gramsText(total.protein_g)} · Carboidrato {gramsText(total.carb_g)} · Gordura {gramsText(total.fat_g)}</p>
          </section>
          {error ? <p role="alert" className={`text-xs text-red-400 ${WRAP}`}>{error}</p> : null}
          <button type="button" disabled={save.isPending} onClick={() => { setError(null); setBadKey(undefined); save.mutate(); }} className="min-h-12 w-full rounded-xl gradient-orange text-sm font-semibold text-primary-foreground disabled:opacity-50" data-testid="food-save">{save.isPending ? "Salvando…" : editing ? "Salvar alterações" : "Salvar registro"}</button>
          {!editing ? <button type="button" onClick={() => { setStep("form"); setError(null); }} className="min-h-11 w-full text-sm font-semibold text-muted-foreground">Voltar e mudar o que comi</button> : null}
        </>
      )}
      <button type="button" onClick={close} className="min-h-11 w-full text-sm font-semibold text-muted-foreground">Fechar</button>
    </div>
  );
}

/** "Registrar o que comi": escreve e/ou fotografa, a Vertexa estima, a pessoa confere, edita e salva. Também marca a refeição do plano como comida. */
export default function FoodLogSheet(props: Props) {
  const { open, onOpenChange, entry } = props;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" aria-describedby="food-log-desc" className="bg-background border-border rounded-t-3xl max-w-[430px] mx-auto h-[92dvh] overflow-y-auto px-4 pb-8">
        <SheetTitle className="font-display text-base text-foreground flex items-center gap-2"><MsIcon name="restaurant" size={20} className="text-primary" /> {entry ? "Corrigir registro" : "Registrar o que comi"}</SheetTitle>
        <SheetDescription id="food-log-desc" className="text-xs">{entry ? "Mude o que precisar e salve." : "Escreva o que comeu ou mande uma foto do prato. A estimativa é aproximada: você confere antes de salvar."}</SheetDescription>
        {open ? <Body {...props} /> : null}
      </SheetContent>
    </Sheet>
  );
}
