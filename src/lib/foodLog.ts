// "Registrar o que comi" e Diário alimentar (Quadro #2575). Puro: tipos, texto para leigo, conta dos itens e validação do que o paciente edita.
export type MealSlot = "cafe" | "lanche_manha" | "almoco" | "lanche_tarde" | "jantar" | "ceia" | "outro";
export type EntrySource = "manual" | "estimativa_exemplo" | "ia" | "texto" | "foto" | "rotulo" | "codigo";

export const SLOTS: { id: MealSlot; label: string }[] = [
  { id: "cafe", label: "Café da manhã" }, { id: "lanche_manha", label: "Lanche da manhã" }, { id: "almoco", label: "Almoço" },
  { id: "lanche_tarde", label: "Lanche da tarde" }, { id: "jantar", label: "Jantar" }, { id: "ceia", label: "Ceia" }, { id: "outro", label: "Outro" },
];
export const slotLabel = (s: MealSlot): string => SLOTS.find((x) => x.id === s)?.label ?? "Outro";

/** Refeição provável pelo horário (o paciente pode trocar). */
export function defaultSlot(hour: number): MealSlot {
  if (hour >= 5 && hour < 10) return "cafe";
  if (hour >= 10 && hour < 12) return "lanche_manha";
  if (hour >= 12 && hour < 15) return "almoco";
  if (hour >= 15 && hour < 18) return "lanche_tarde";
  if (hour >= 18 && hour < 22) return "jantar";
  if (hour >= 22 || hour < 1) return "ceia";
  return "outro";
}

/** Item como o paciente vê e edita: números em texto (vírgula pt-BR) para não brigar com a digitação. */
export interface DraftItem { key: string; name: string; quantity_text: string; kcal: string; protein_g: string; carb_g: string; fat_g: string; uncertain: boolean }
export interface SavedItem { name: string; quantity_text: string; kcal: number; protein_g: number; carb_g: number; fat_g: number }
export interface Macros { kcal: number; protein_g: number; carb_g: number; fat_g: number }

export const MAX_ITEMS = 30;
export const MAX_NOTE = 600;
const LIMITS = { kcal: 5000, protein_g: 500, carb_g: 800, fat_g: 500 } as const;

const r1 = (n: number) => Math.round(n * 10) / 10;

/** "1,5" ou "1.5" → 1.5; vazio → 0 (campo não preenchido); inválido ou negativo → null. */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(",", ".");
  if (t === "") return 0;
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
export const numText = (n: number): string => (Number.isInteger(n) ? String(n) : String(r1(n)).replace(".", ","));

export function toDraft(i: SavedItem & { uncertain?: boolean }, key: string): DraftItem {
  return { key, name: i.name, quantity_text: i.quantity_text ?? "", kcal: numText(i.kcal), protein_g: numText(i.protein_g), carb_g: numText(i.carb_g), fat_g: numText(i.fat_g), uncertain: Boolean(i.uncertain) };
}
export const blankDraft = (key: string): DraftItem => ({ key, name: "", quantity_text: "", kcal: "", protein_g: "", carb_g: "", fat_g: "", uncertain: false });

export type DraftCheck = { ok: true; items: SavedItem[]; total: Macros } | { ok: false; message: string; itemKey?: string };

/** Confere o que o paciente vai salvar: ao menos 1 item com nome, números válidos dentro do limite. Mensagem em português simples. */
export function checkDraft(items: DraftItem[]): DraftCheck {
  const filled = items.filter((i) => i.name.trim() !== "" || i.kcal.trim() !== "");
  if (filled.length === 0) return { ok: false, message: "Coloque pelo menos um alimento." };
  if (filled.length > MAX_ITEMS) return { ok: false, message: `No máximo ${MAX_ITEMS} alimentos por registro.` };
  const out: SavedItem[] = [];
  for (const i of filled) {
    if (i.name.trim() === "") return { ok: false, message: "Falta o nome de um alimento.", itemKey: i.key };
    const v = { kcal: parseNum(i.kcal), protein_g: parseNum(i.protein_g), carb_g: parseNum(i.carb_g), fat_g: parseNum(i.fat_g) };
    for (const k of ["kcal", "protein_g", "carb_g", "fat_g"] as const) {
      const n = v[k];
      if (n == null) return { ok: false, message: `Confira os números de “${i.name.trim()}”: use só dígitos e vírgula.`, itemKey: i.key };
      if (n > LIMITS[k]) return { ok: false, message: `O valor de “${i.name.trim()}” parece alto demais. Confira.`, itemKey: i.key };
    }
    out.push({ name: i.name.trim().slice(0, 80), quantity_text: i.quantity_text.trim().slice(0, 60), kcal: r1(v.kcal!), protein_g: r1(v.protein_g!), carb_g: r1(v.carb_g!), fat_g: r1(v.fat_g!) });
  }
  return { ok: true, items: out, total: sumMacros(out) };
}

export function sumMacros(items: Macros[]): Macros {
  const s = { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0 };
  for (const i of items) { s.kcal += i.kcal; s.protein_g += i.protein_g; s.carb_g += i.carb_g; s.fat_g += i.fat_g; }
  return { kcal: r1(s.kcal), protein_g: r1(s.protein_g), carb_g: r1(s.carb_g), fat_g: r1(s.fat_g) };
}

/** Total ao vivo do rascunho (campo inválido conta 0 até a pessoa corrigir). */
export const draftTotal = (items: DraftItem[]): Macros =>
  sumMacros(items.map((i) => ({ kcal: parseNum(i.kcal) ?? 0, protein_g: parseNum(i.protein_g) ?? 0, carb_g: parseNum(i.carb_g) ?? 0, fat_g: parseNum(i.fat_g) ?? 0 })));

// ─────────── Diário (RPC my_food_diary) ───────────
export const FOOD_DIARY_KEY = ["foodDiary"] as const;
export interface DiaryEntry {
  id: string; meal_slot: MealSlot; eaten_time: string | null; note: string | null; photo_path: string | null; items: SavedItem[];
  kcal: number; protein_g: number; carb_g: number; fat_g: number; source: EntrySource; created_at: string;
}
export interface DiaryDay {
  day: string;
  plan: Macros & { meals_done: number; incomplete_meals: number; meals: { meal_id: string; name: string | null; time: string | null; option: number; kcal: number | null }[] };
  free: Macros & { count: number };
  total: Macros;
  entries: DiaryEntry[];
}
export interface FoodDiary {
  has_plan: boolean; plan_title: string | null; notice: string; from: string; to: string;
  target: { kcal: number | null; protein_g: number | null; carb_g: number | null; fat_g: number | null } | null;
  days: DiaryDay[];
}
export const EMPTY_DAY = (day: string): DiaryDay => ({
  day, plan: { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0, meals_done: 0, incomplete_meals: 0, meals: [] },
  free: { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0, count: 0 }, total: { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0 }, entries: [],
});

const num = (v: number, d = 0) => v.toLocaleString("pt-BR", { maximumFractionDigits: d });
export const kcalText = (v: number): string => `≈ ${num(v)} kcal`;
export const gramsText = (v: number): string => `${num(v, 1)} g`;

export type DayStatus = "sem_meta" | "dentro" | "abaixo" | "acima";
export function dayStatus(totalKcal: number, targetKcal: number | null | undefined): DayStatus {
  if (targetKcal == null || targetKcal <= 0) return "sem_meta";
  if (totalKcal > targetKcal * 1.1) return "acima";
  if (totalKcal < targetKcal * 0.9) return "abaixo";
  return "dentro";
}
/** Sem tom de cobrança: só diz onde o dia está contra a meta da nutricionista. */
export function statusMessage(totalKcal: number, targetKcal: number | null | undefined): string {
  const s = dayStatus(totalKcal, targetKcal);
  if (s === "sem_meta") return "Sua nutricionista ainda não definiu uma meta de calorias.";
  const diff = Math.round(Math.abs(totalKcal - (targetKcal as number)));
  if (s === "dentro") return `Você está dentro da meta de ${num(targetKcal as number)} kcal.`;
  return s === "acima" ? `Passou ≈ ${num(diff)} kcal da meta de ${num(targetKcal as number)} kcal.` : `Ainda cabem ≈ ${num(diff)} kcal na meta de ${num(targetKcal as number)} kcal.`;
}

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function lastDays(n: number, today = new Date()): string[] {
  return Array.from({ length: n }, (_, k) => dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - k)));
}
export function dayTitle(key: string, today = new Date()): string {
  if (key === dayKey(today)) return "Hoje";
  if (key === lastDays(2, today)[1]) return "Ontem";
  const [y, m, d] = key.split("-").map(Number);
  const t = new Date(y, m - 1, d).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  // Só a primeira letra maiúscula ("Quinta-feira, 10 de dezembro"); o CSS capitalize deixava "Quinta-Feira, 10 De Dezembro".
  return t.charAt(0).toUpperCase() + t.slice(1);
}
export function dayChip(key: string): { weekday: string; day: string } {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return { weekday: dt.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", ""), day: String(d) };
}

export const SOURCE_NOTE: Record<EntrySource, string | null> = {
  manual: null,
  estimativa_exemplo: "Estimativa de exemplo",
  ia: "Estimado por IA e conferido por você",
  texto: "Estimado pelo texto e conferido por você",
  foto: "Estimado pela foto e conferido por você",
  rotulo: "Lido do rótulo",
  codigo: "Lido do código de barras",
};
