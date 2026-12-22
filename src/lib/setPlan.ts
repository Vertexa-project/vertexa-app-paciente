// Séries por tipo do exercício (Quadro #2694): textos curtos para o paciente. PURO. Plano antigo (sem set_plan) não passa por aqui.
export interface RawSetEntry { type?: string | null; count?: number | null; reps?: string | null; technique?: string | null }
const TECHNIQUE: Record<string, string> = { dropset: "drop-set", restpause: "rest-pause", falha: "falha" };

/** "1 aquecimento · 3×8-12 · última drop-set". Vazio quando não há set_plan válido. */
export function setPlanText(plan: RawSetEntry[] | null | undefined): string {
  if (!Array.isArray(plan)) return "";
  const parts: string[] = [];
  for (const s of plan) {
    const n = Math.max(1, Math.round(Number(s?.count) || 1));
    const reps = (s?.reps ?? "").toString().trim();
    if (s?.type === "warmup") parts.push(`${n} ${n === 1 ? "aquecimento" : "aquecimentos"}`);
    else if (s?.type === "working") parts.push(reps ? `${n}×${reps}` : `${n} ${n === 1 ? "série" : "séries"}`);
    else if (s?.type === "last") parts.push(`última ${[reps, s.technique ? TECHNIQUE[s.technique] ?? "" : ""].filter(Boolean).join(" ")}`.trim());
  }
  return parts.join(" · ");
}
/** A coluna guarda RIR ("1-2") ou PSE ("PSE 7") (Quadro #3428). */
export const rirText = (rir: string | null | undefined): string => {
  const v = (rir ?? "").trim();
  if (!v || /^pse$/i.test(v)) return "";
  return /^pse\b/i.test(v) ? v : `RIR ${v}`;
};
/** Linha única da lista: com set_plan, "1 aquecimento · 3×8-12 · RIR 1-2"; sem, o texto antigo ("3 séries • 10 reps"). */
export function exerciseLine(ex: { sets: { reps: number }[]; setPlan?: string; rir?: string }): string {
  if (ex.setPlan) return [ex.setPlan, ex.rir ? rirText(ex.rir) : ""].filter(Boolean).join(" · ");
  return `${ex.sets.length} séries • ${ex.sets[0]?.reps} reps`;
}
