import { macroShares, type Macros } from "@/lib/plan51/photo/recalc";

function Ring({ label, grams, share, color }: { label: string; grams: number; share: number; color: string }) {
  const r = 30, c = 2 * Math.PI * r;
  return (
    <div className="flex flex-1 flex-col items-center gap-2 rounded-3xl border border-foreground/10 bg-surface px-2 py-3" data-testid={`ring-${label}`}>
      <span className="text-xs font-bold uppercase tracking-widest text-foreground/60">{label}</span>
      <svg width="76" height="76" viewBox="0 0 76 76" role="img" aria-label={`${label}: ${Math.round(grams)} g`}>
        <circle cx="38" cy="38" r={r} fill="none" stroke="var(--border)" strokeWidth="8" />
        <circle cx="38" cy="38" r={r} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" strokeDasharray={`${c * share} ${c}`} transform="rotate(-90 38 38)" />
        <text x="38" y="43" textAnchor="middle" fill="var(--text)" fontSize="14">{Math.round(grams)}g</text>
      </svg>
      <span className="text-xs text-foreground/50">{Math.round(share * 100)}% das kcal</span>
    </div>
  );
}

export default function MacroRings({ total }: { total: Macros }) {
  const s = macroShares(total);
  return (
    <div className="grid grid-cols-3 gap-2">
      <Ring label="Proteína" grams={total.protein_g} share={s.protein} color="var(--brand)" />
      <Ring label="Carbo" grams={total.carb_g} share={s.carb} color="var(--diet-fill)" />
      <Ring label="Gordura" grams={total.fat_g} share={s.fat} color="var(--text)" />
    </div>
  );
}
