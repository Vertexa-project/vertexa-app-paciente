import { useCallback, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import P51Sheet from "./Sheet";
import { P51Icon } from "./icons";
import { foodIconName } from "./foodIcon";
import { n0 } from "./format";
import { useSpeech } from "./useSpeech";
import { useMealWrites } from "./usePlan51";
import { estimateMealText, saveTextEntry, type TextEstimate } from "@/lib/api/plan51";
import { defaultSlot } from "@/lib/foodLog";
import { minutesOf } from "@/lib/plan51/clock";
import { optionKcal } from "@/lib/plan51/macros";
import type { PlanMeal } from "@/lib/plan51/types";

const PORTION_CHOICES: { v: number; label: string }[] = [{ v: 0.5, label: "½" }, { v: 1, label: "Inteiro" }, { v: 1.5, label: "1,5×" }, { v: 0, label: "Pulei" }];
const QUICK: { label: string; icon: "block" | "sync" | "restaurant"; text: string }[] = [
  { label: "sem whey", icon: "block", text: "sem whey" }, { label: "troquei a fruta", icon: "sync", text: "troquei a fruta" }, { label: "comi fora", icon: "restaurant", text: "comi fora" },
];

/** Tela 3: Comi outra opção. Sugestão do plano + porção, ou texto/microfone com conferência antes de gravar. Cancelar no topo (ajuste 6). */
export default function CommiOutraSheet({ open, onOpenChange, meal, excludeIndex, onSaved, onPhoto }: {
  open: boolean; onOpenChange: (o: boolean) => void; meal: PlanMeal; excludeIndex: number; onSaved: (message: string) => void; onPhoto: () => void;
}) {
  const suggestions = meal.options.filter((o) => o.index !== excludeIndex);
  const [selected, setSelected] = useState<number | null>(suggestions[0]?.index ?? null);
  const [portion, setPortion] = useState(1);
  const [text, setText] = useState("");
  const [review, setReview] = useState<TextEstimate | null>(null);
  const { register, refresh } = useMealWrites();
  const addText = useCallback((t: string) => { setText((p) => (p ? `${p} ${t}` : t)); setSelected(null); }, []);
  const speech = useSpeech(addText);

  const estimate = useMutation({ mutationFn: () => estimateMealText({ text: text.trim(), mealId: meal.id }), onSuccess: setReview });
  const saveText = useMutation({
    mutationFn: async (r: TextEstimate) => {
      const mins = minutesOf(meal.time);
      await saveTextEntry({
        mealId: meal.id, mealSlot: defaultSlot(mins == null ? new Date().getHours() : Math.floor(mins / 60)), note: text.trim(),
        items: r.items.map((i) => ({ name: i.name, quantity_text: i.grams != null ? `${Math.round(i.grams)} g` : "", kcal: i.kcal, protein_g: i.protein_g, carb_g: i.carb_g, fat_g: i.fat_g })),
        total: r.total,
      });
      await refresh();
      return r;
    },
    onSuccess: (r) => onSaved(`${meal.name} registrado · texto · ${n0(r.total.kcal)} kcal`),
  });

  const sel = suggestions.find((o) => o.index === selected);
  const skipping = portion === 0;
  const kcal = sel ? Math.round(optionKcal(sel) * portion) : 0;
  const textMode = selected === null && text.trim() !== "";
  const busy = register.isPending || estimate.isPending || saveText.isPending;
  const err = register.isError || estimate.isError || saveText.isError;

  const savePlan = async () => {
    const idx = sel?.index ?? excludeIndex;
    await register.mutateAsync({ mealId: meal.id, optionIndex: idx, portion });
    const code = meal.options.find((o) => o.index === idx)?.code;
    onSaved(skipping ? `${meal.name}: pulei` : `${meal.name} registrado · ${code} · ${n0(kcal)} kcal`);
  };
  const canSave = textMode || skipping || !!sel;
  const label = review ? `Salvar · ${n0(review.total.kcal)} kcal` : textMode ? "Estimar e conferir" : skipping ? "Salvar · Pulei" : sel ? `Salvar · ${n0(kcal)} kcal` : "Salvar";
  const onPrimary = () => { if (review) saveText.mutate(review); else if (textMode && !skipping) estimate.mutate(); else void savePlan().catch(() => undefined); };

  return (
    <P51Sheet open={open} onOpenChange={onOpenChange} title="O que você comeu?" description="Escolha uma sugestão do plano, escreva ou fotografe" testId="p51-outra-sheet">
      <div className="flex items-center justify-between gap-3 pb-1 pt-1">
        <h2 className="font-display text-2xl font-bold text-foreground">O que você comeu?</h2>
        <button type="button" onClick={() => onOpenChange(false)} className="min-h-11 shrink-0 rounded-full bg-muted px-5 text-base font-semibold text-foreground outline-none">Cancelar</button>
      </div>
      <p className="pb-4 text-[15px] text-muted-foreground">Toque numa sugestão, escreva ou fotografe.</p>

      {review ? (
        <section data-testid="p51-review" className="flex flex-col gap-3">
          <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Confira o que entendi</p>
          <ul className="flex flex-col gap-2">
            {review.items.map((i, k) => (
              <li key={k} className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 text-[15px]">
                <span className="text-foreground">{i.name}{i.grams != null ? <span className="text-muted-foreground"> · {Math.round(i.grams)} g</span> : null}</span>
                <span className="text-muted-foreground">{i.matched ? `${n0(i.kcal)} kcal` : "sem valor"}</span>
              </li>
            ))}
          </ul>
          {review.notice ? <p className="text-xs text-muted-foreground">{review.notice}</p> : null}
          <button type="button" onClick={() => setReview(null)} className="self-start text-sm font-semibold text-[#FF4D1F]">Voltar e editar</button>
        </section>
      ) : (
        <>
          {suggestions.length > 0 ? (
            <>
              <p className="pb-2 text-[12px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Sugestões do seu plano</p>
              <div role="radiogroup" aria-label="Sugestões do seu plano" className="flex flex-col gap-2">
                {suggestions.map((o) => {
                  const on = o.index === selected;
                  return (
                    <button key={o.index} type="button" role="radio" aria-checked={on} onClick={() => { setSelected(o.index); setText(""); if (portion === 0) setPortion(1); }}
                      className={`flex min-h-[64px] items-center gap-3 rounded-[20px] border bg-card px-4 py-2 text-left ${on ? "border-[#FF4D1F]" : "border-border"}`}>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-[#FBBF24]"><P51Icon name={foodIconName(o.items[0]?.name ?? o.textItems[0] ?? "")} size={20} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-base font-semibold text-foreground">{o.code}{o.name ? ` · ${o.name}` : ""}</span>
                        <span className="block text-[12px] uppercase tracking-wide text-muted-foreground">{n0(optionKcal(o))} kcal</span>
                      </span>
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-[#FF4D1F]" : "border-muted-foreground/50"}`}>{on ? <span className="h-3.5 w-3.5 rounded-full bg-[#FF4D1F]" /> : null}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : null}

          <p className="pb-2 pt-5 text-[12px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Quanto comeu</p>
          <div role="radiogroup" aria-label="Quanto comeu" className="grid grid-cols-4 gap-1">
            {PORTION_CHOICES.map((p) => (
              <button key={p.v} type="button" role="radio" aria-checked={portion === p.v} onClick={() => setPortion(p.v)}
                className={`min-h-11 rounded-xl border text-[15px] font-semibold ${portion === p.v ? "border-[#FF4D1F] text-[#FF4D1F]" : "border-transparent text-foreground"}`}>{p.label}</button>
            ))}
          </div>

          <p className="pb-2 pt-5 text-[12px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Ou escreva</p>
          <div className="flex items-start gap-3 rounded-[20px] border border-border bg-card p-3">
            <P51Icon name="edit" size={18} className="mt-2 shrink-0 text-foreground" />
            <textarea value={text} onChange={(e) => { setText(e.target.value); if (e.target.value) setSelected(null); }} rows={2} maxLength={600} aria-label="O que você comeu"
              placeholder="comi a vitamina sem o whey e um pão de queijo" className="min-h-[52px] flex-1 resize-none bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground" />
            {speech.supported ? (
              <button type="button" onClick={speech.toggle} aria-label={speech.listening ? "Parar de ouvir" : "Falar"} aria-pressed={speech.listening}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${speech.listening ? "border-[#FF4D1F] text-[#FF4D1F]" : "border-border text-foreground"}`}><P51Icon name="mic" size={20} /></button>
            ) : null}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK.map((q) => (
              <button key={q.label} type="button" onClick={() => addText(q.text)} className="flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-[15px] text-foreground">
                <P51Icon name={q.icon} size={16} className="text-muted-foreground" />{q.label}
              </button>
            ))}
          </div>
        </>
      )}

      {err ? <p role="alert" className="pt-3 text-sm text-red-400">Não consegui concluir agora. Tente de novo.</p> : null}
      <div className="sticky bottom-0 -mx-1 mt-4 grid grid-cols-[1fr_1.4fr] gap-3 bg-[hsl(0_0%_9%)] px-1 pb-1 pt-3">
        <button type="button" onClick={onPhoto} className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-muted text-base font-bold text-foreground"><P51Icon name="camera" size={20} /> Foto</button>
        <button type="button" data-testid="p51-save" disabled={!canSave || busy} onClick={onPrimary} className="min-h-14 rounded-full bg-[#FF4D1F] text-base font-bold text-white disabled:opacity-50">{label}</button>
      </div>
    </P51Sheet>
  );
}
