import { defaultSlot, type MealSlot } from "@/lib/foodLog";

export interface PickableMeal { id: string; name: string; time: string }

/** "12:30" → minutos do dia; inválido → null. */
export function minutesOf(time: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(time.trim());
  if (!m) return null;
  const h = Number(m[1]), mm = Number(m[2]);
  return h < 24 && mm < 60 ? h * 60 + mm : null;
}

/** Refeição do plano mais perto da hora atual (empate: a que já passou). Sem horário válido em nenhuma: a primeira. */
export function pickMealByTime<T extends PickableMeal>(meals: T[], now: Date): T | null {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  let best: { meal: T; diff: number } | null = null;
  for (const meal of meals) {
    const t = minutesOf(meal.time);
    if (t == null) continue;
    const diff = Math.abs(t - nowMin) + (t > nowMin ? 0.5 : 0);
    if (!best || diff < best.diff) best = { meal, diff };
  }
  return best?.meal ?? meals[0] ?? null;
}

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** meal_slot do food_entries a partir do nome da refeição do plano (cai na hora do dia). */
export function slotFromMeal(name: string | null | undefined, fallbackHour: number): MealSlot {
  const n = norm(name ?? "");
  const lanche = n.includes("lanche") || n.includes("colacao");
  if (n.includes("cafe") || n.includes("desjejum")) return "cafe";
  if (lanche && (n.includes("manha") || n.includes("manhã"))) return "lanche_manha";
  if (lanche && n.includes("tarde")) return "lanche_tarde";
  if (n.includes("almoco")) return "almoco";
  if (n.includes("jantar")) return "jantar";
  if (n.includes("ceia")) return "ceia";
  if (lanche) return fallbackHour < 12 ? "lanche_manha" : "lanche_tarde";
  return defaultSlot(fallbackHour);
}
