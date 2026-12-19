import type { PlanMeal } from "./types";

/** "07:00" ou "7h30" → minutos do dia; inválido → null. */
export function minutesOf(time: string): number | null {
  const m = /^\s*(\d{1,2})\s*[:hH]\s*(\d{2})?/.exec(time);
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2] ?? 0);
  return h < 24 && mi < 60 ? h * 60 + mi : null;
}

/** Refeição da hora atual: a de horário mais próximo de agora (empate = a mais cedo). Sem horários, a primeira. */
export function currentMeal(meals: PlanMeal[], now: Date): PlanMeal | undefined {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  let best: PlanMeal | undefined, bestD = Infinity;
  for (const m of meals) {
    const t = minutesOf(m.time);
    if (t == null) continue;
    const d = Math.abs(t - nowMin);
    if (d < bestD) { best = m; bestD = d; }
  }
  return best ?? meals[0];
}

/** "07:10" a partir de ISO (hora local) ou de "07:10:00". */
export function clockText(v: string | null | undefined): string {
  if (!v) return "";
  if (/^\d{2}:\d{2}/.test(v) && !v.includes("T")) return v.slice(0, 5);
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "" : `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
