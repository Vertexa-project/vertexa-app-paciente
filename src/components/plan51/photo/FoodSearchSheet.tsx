import { useEffect, useState } from "react";
import PickerSheet from "./PickerSheet";
import { IconSearch } from "./icons";
import { searchFoods } from "@/lib/plan51/photo/api";
import type { FoodHit } from "@/lib/plan51/photo/recalc";

/** Busca na calculadora (vertexa-food-calc search). Serve para item sem par e para "+ Item". */
export default function FoodSearchSheet({ initial, onPick, onClose }: { initial: string; onPick: (f: FoodHit) => void; onClose: () => void }) {
  const [q, setQ] = useState(initial);
  const [hits, setHits] = useState<FoodHit[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setHits([]); return; }
    let off = false;
    setState("loading");
    const t = setTimeout(() => { searchFoods(term).then((r) => { if (!off) { setHits(r); setState("idle"); } }).catch(() => { if (!off) setState("error"); }); }, 250);
    return () => { off = true; clearTimeout(t); };
  }, [q]);
  return (
    <PickerSheet title="Escolha o alimento" onClose={onClose} testId="photo-food-search">
      <label className="mb-3 flex items-center gap-2 rounded-2xl bg-surface-2 px-4 py-3"><IconSearch className="shrink-0 text-foreground/60" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar alimento" aria-label="Buscar alimento" className="w-full bg-transparent outline-none" /></label>
      {state === "error" && <p className="py-2 text-sm text-action-text">Não consegui buscar agora. Tente de novo.</p>}
      {state === "idle" && q.trim().length >= 2 && hits.length === 0 && <p className="py-2 text-sm text-foreground/60">Nenhum alimento encontrado.</p>}
      <ul className="flex flex-col gap-2">
        {hits.map((f) => (
          <li key={f.id}><button type="button" onClick={() => onPick(f)} className="flex w-full items-center justify-between rounded-2xl bg-surface-2 px-4 py-3 text-left">
            <span>{f.name}</span><span className="text-sm text-foreground/60">{Math.round(f.kcal_100g)} kcal/100 g</span></button></li>
        ))}
      </ul>
    </PickerSheet>
  );
}
