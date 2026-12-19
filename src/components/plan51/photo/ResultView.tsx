import { useState } from "react";
import MacroRings from "./MacroRings";
import DiscardDialog from "./DiscardDialog";
import FoodSearchSheet from "./FoodSearchSheet";
import { IconBack, IconLeaf, IconMinus, IconPlus, IconX } from "./icons";
import { applyFood, canSave, kcalBand, newItemFromFood, stepItem, sumItems, totalGrams, type ClosestOption, type FoodHit, type PhotoItem } from "@/lib/plan51/photo/recalc";

interface Props {
  previewUrl: string | null; mealLabel: string; dish: string | null; initialItems: PhotoItem[];
  closest: ClosestOption | null; notice?: string; saving: boolean; saveError: string | null;
  onRetake: () => void; onDiscard: () => void; onSave: (items: PhotoItem[]) => void;
}

type Search = { mode: "match"; key: string; name: string } | { mode: "add" } | null;

export default function ResultView({ previewUrl, mealLabel, dish, initialItems, closest, notice, saving, saveError, onRetake, onDiscard, onSave }: Props) {
  const [items, setItems] = useState(initialItems);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [search, setSearch] = useState<Search>(null);
  const total = sumItems(items);
  const band = kcalBand(total.kcal);
  const ok = canSave(items);
  const pending = items.filter((i) => !i.matched).length;
  const title = dish?.trim() || items.map((i) => i.name).slice(0, 3).join(", ");

  const pick = (f: FoodHit) => {
    if (search?.mode === "match") { const key = search.key; setItems((xs) => xs.map((i) => (i.key === key ? applyFood(i, f) : i))); }
    else if (search?.mode === "add") setItems((xs) => [...xs, newItemFromFood(f, `n${Date.now()}${xs.length}`)]);
    setSearch(null);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-surface text-foreground" data-testid="photo-result">
      <div className="relative h-56 bg-black">
        {previewUrl && <img src={previewUrl} alt="Foto do prato" className="h-full w-full object-cover" />}
        <button type="button" onClick={onRetake} className="absolute left-5 top-5 flex h-12 items-center gap-1 rounded-2xl bg-black/70 pl-3 pr-4 font-semibold"><IconBack />Refazer foto</button>
        <button type="button" aria-label="Fechar" onClick={() => setConfirmDiscard(true)} className="absolute right-5 top-5 grid h-12 w-12 place-items-center rounded-2xl bg-black/70"><IconX /></button>
      </div>
      <div className="-mt-6 mx-auto flex max-w-xl flex-col gap-4 rounded-t-[32px] bg-surface px-5 pb-10 pt-5">
        <div className="flex flex-wrap justify-center gap-2 text-xs font-bold uppercase tracking-widest">
          <span className="rounded-full border border-foreground/15 px-3 py-2">{mealLabel}</span>
          <span className="rounded-full border border-foreground/15 px-3 py-2" data-testid="photo-grams">≈ {totalGrams(items)} g</span>
          {closest && <span className="rounded-full border border-done/50 px-3 py-2 text-done" data-testid="photo-closest">≈ opção {closest.code ?? closest.option_index}</span>}
        </div>
        <h1 className="text-center text-2xl font-semibold">{title}</h1>
        <section className="flex items-end justify-between rounded-3xl border border-foreground/10 bg-surface p-5" aria-label="Total estimado">
          <div><p className="text-xs font-bold uppercase tracking-widest text-foreground/60">Total estimado</p>
            <p className="mt-1"><span className="text-4xl" data-testid="photo-kcal">≈ {Math.round(total.kcal)}</span> <span className="text-foreground/60">kcal</span></p></div>
          <div className="text-right text-xs uppercase tracking-wider text-foreground/60">
            <p data-testid="photo-band">FAIXA {band.min}–{band.max}</p>
            {closest && <p className="mt-1">{closest.code ?? `Opção ${closest.option_index}`} do plano: {Math.round(closest.kcal)}</p>}
          </div>
        </section>
        <MacroRings total={total} />
        {notice && <p className="text-xs text-foreground/50">{notice}</p>}
        <h2 className="mt-1 text-xs font-bold uppercase tracking-widest text-foreground/60">Ajuste as quantidades</h2>
        <ul className="divide-y divide-foreground/10 border-t border-foreground/10">
          {items.map((i) => (
            <li key={i.key} className="flex items-center gap-3 py-3" data-testid="photo-item" data-matched={i.matched}>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface-2 text-diet"><IconLeaf width={18} height={18} /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate">{i.name}</p>
                {!i.matched
                  ? <p className="text-xs text-diet">Não achei este alimento. <button type="button" className="font-semibold underline" onClick={() => setSearch({ mode: "match", key: i.key, name: i.name })}>Escolher na lista</button> · <button type="button" className="underline" onClick={() => setItems((xs) => xs.filter((x) => x.key !== i.key))}>Remover</button></p>
                  : i.uncertain && <p className="text-xs text-foreground/50">Não tenho certeza: confira</p>}
              </div>
              {i.matched && (
                <div className="flex items-center gap-2">
                  <button type="button" aria-label={`Diminuir ${i.name}`} onClick={() => setItems((xs) => xs.map((x) => (x.key === i.key ? stepItem(x, -1) : x)))} className="grid h-10 w-10 place-items-center rounded-xl bg-surface-2"><IconMinus /></button>
                  <span className="w-14 text-center" data-testid="photo-item-grams">{i.grams} g</span>
                  <button type="button" aria-label={`Aumentar ${i.name}`} onClick={() => setItems((xs) => xs.map((x) => (x.key === i.key ? stepItem(x, 1) : x)))} className="grid h-10 w-10 place-items-center rounded-xl bg-surface-2"><IconPlus /></button>
                </div>
              )}
            </li>
          ))}
        </ul>
        {pending > 0 && <p role="status" className="text-sm text-diet" data-testid="photo-pending">Escolha ou remova {pending === 1 ? "o item marcado" : `os ${pending} itens marcados`} para salvar.</p>}
        {saveError && <p role="alert" className="text-sm text-action-text">{saveError}</p>}
        <div className="flex gap-3">
          <button type="button" onClick={() => setSearch({ mode: "add" })} className="h-14 flex-1 rounded-full bg-surface-2 font-semibold">+ Item</button>
          <button type="button" disabled={!ok || saving} onClick={() => onSave(items)} data-testid="photo-save" className="h-14 flex-[1.4] rounded-full bg-action font-semibold disabled:opacity-40">{saving ? "Salvando…" : `Salvar no ${mealLabel.toLowerCase()}`}</button>
        </div>
      </div>
      {confirmDiscard && <DiscardDialog onKeep={() => setConfirmDiscard(false)} onDiscard={onDiscard} />}
      {search && <FoodSearchSheet initial={search.mode === "match" ? search.name : ""} onPick={pick} onClose={() => setSearch(null)} />}
    </div>
  );
}
