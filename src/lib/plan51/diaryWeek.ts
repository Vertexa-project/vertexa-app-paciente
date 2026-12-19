// Meu diário (Tela 6): semana S T Q Q S S D, contas do dia e origem de cada registro. Puro.
import { consumed, logMacros, optionOf } from "./dayTotals";
import { clockText } from "./clock";
import { optionKcal } from "./macros";
import type { EntryRow, LogRow, Macros, Plan51 } from "./types";

export const WEEK_LETTERS = ["S", "T", "Q", "Q", "S", "S", "D"] as const;
const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Segunda a domingo da semana de `today` (chaves yyyy-mm-dd locais). */
export function weekKeys(today: Date): string[] {
  const dow = (today.getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, k) => key(new Date(today.getFullYear(), today.getMonth(), today.getDate() - dow + k)));
}

export interface DayLog extends LogRow { day: string }
export interface DayEntry extends EntryRow { day: string }

export interface DiaryItem {
  kind: "plan" | "skip" | "entry" | "pending";
  mealId: string | null;
  title: string;
  /** "B1 · do plano · 07:10", "foto · 12:40", "texto · 12:40"; vazio no pendente. */
  origin: string;
  kcal: number;
  id?: string;
}

export interface DiaryDay {
  day: string;
  eaten: Macros;
  items: DiaryItem[];
  future: boolean;
}

const ENTRY_ORIGIN: Record<string, string> = { texto: "texto", foto: "foto", rotulo: "rótulo", codigo: "código" };

export function buildDay(plan: Plan51, day: string, logs: DayLog[], entries: DayEntry[], todayKey: string): DiaryDay {
  const dl = logs.filter((l) => l.day === day);
  const de = entries.filter((e) => e.day === day);
  const items: DiaryItem[] = [];
  const sorted = [...dl].sort((a, b) => (a.consumedAt ?? "").localeCompare(b.consumedAt ?? ""));
  for (const l of sorted) {
    const meal = plan.meals.find((m) => m.id === l.mealId);
    if (!meal) continue;
    const opt = optionOf(meal, l.optionIndex);
    const t = clockText(l.consumedAt);
    if (l.portion <= 0) { items.push({ kind: "skip", mealId: meal.id, title: meal.name, origin: ["Pulei", t].filter(Boolean).join(" · "), kcal: 0 }); continue; }
    items.push({
      kind: "plan", mealId: meal.id, title: meal.name, kcal: Math.round(logMacros(plan, l).kcal),
      origin: [opt?.code, l.portion === 1 ? "do plano" : `do plano · ${l.portion === 0.5 ? "½" : "1,5×"}`, t].filter(Boolean).join(" · "),
    });
  }
  for (const e of de) {
    const meal = plan.meals.find((m) => m.id === e.mealId);
    items.push({
      kind: "entry", id: e.id, mealId: e.mealId, title: meal?.name ?? e.mealSlot ?? "Refeição", kcal: Math.round(e.kcal),
      origin: [ENTRY_ORIGIN[e.source ?? ""] ?? "registro livre", clockText(e.eatenTime)].filter(Boolean).join(" · "),
    });
  }
  if (day === todayKey) {
    const done = new Set([...dl.map((l) => l.mealId), ...de.map((e) => e.mealId)]);
    for (const m of plan.meals) if (!done.has(m.id)) items.push({ kind: "pending", mealId: m.id, title: m.name, origin: "", kcal: m.options[0] ? Math.round(optionKcal(m.options[0])) : 0 });
  }
  return { day, eaten: consumed(plan, dl, de), items, future: day > todayKey };
}

export interface WeekSummary { avgKcal: number; pctPlan: number | null; days: DiaryDay[] }

/** Média = kcal/dia dos dias com registro até hoje. % no plano = kcal que veio do plano ÷ kcal total registrado na semana. */
export function summarizeWeek(plan: Plan51, today: Date, logs: DayLog[], entries: DayEntry[]): WeekSummary {
  const tk = key(today);
  const days = weekKeys(today).map((d) => buildDay(plan, d, logs, entries, tk));
  const logged = days.filter((d) => !d.future && d.eaten.kcal > 0);
  const total = logged.reduce((s, d) => s + d.eaten.kcal, 0);
  const fromPlan = logged.reduce((s, d) => s + d.items.filter((i) => i.kind === "plan").reduce((a, i) => a + i.kcal, 0), 0);
  return { avgKcal: logged.length ? Math.round(total / logged.length) : 0, pctPlan: total > 0 ? Math.round((fromPlan / total) * 100) : null, days };
}

