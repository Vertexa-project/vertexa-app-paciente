// Foto do prato (Quadro #3429, frente C). Puro: recálculo por 100 g, faixa e resposta da IA → itens da tela. Sem chamada de rede.
export const GRAM_STEP = 10;
export const MIN_GRAMS = 10;
export const MAX_GRAMS = 2000;
export const BAND_PCT = 0.12;

export interface Macros { kcal: number; protein_g: number; carb_g: number; fat_g: number }

/** Item do resultado: guarda os valores por 100 g para recalcular sozinho. */
export interface PhotoItem extends Macros {
  key: string;
  name: string;
  grams: number;
  uncertain: boolean;
  matched: boolean;
  food_id: string | null;
  kcal_100g: number;
  protein_100g: number;
  carb_100g: number;
  fat_100g: number;
}

export interface ClosestOption { meal_id: string; option_index: number; code: string | null; name: string | null; kcal: number }

/** Resposta nova de vertexa-food-estimate (contrato do Quadro #3429). */
export interface EstimateResponse {
  mode?: string;
  dish?: string | null;
  items?: Array<Partial<PhotoItem> & { name: string; grams?: number | null; confidence?: number | null }> | null;
  total?: Macros;
  kcal_min?: number | null;
  kcal_max?: number | null;
  closest_option?: ClosestOption | null;
  used?: number;
  limit?: number;
  notice?: string;
}

export interface FoodHit { id: string; name: string; kcal_100g: number; protein_100g: number; carb_100g: number; fat_100g: number; household_default?: string | null }

const r1 = (n: number) => Math.round(n * 10) / 10;
const n0 = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Aplica os valores por 100 g às gramas atuais. */
export function recalcItem(item: PhotoItem, grams: number = item.grams): PhotoItem {
  const g = Math.max(0, grams);
  const f = g / 100;
  return {
    ...item, grams: g,
    kcal: r1(item.kcal_100g * f), protein_g: r1(item.protein_100g * f), carb_g: r1(item.carb_100g * f), fat_g: r1(item.fat_100g * f),
  };
}

/** − / + do item: passo de 10 g, entre 10 g e 2000 g. */
export function stepItem(item: PhotoItem, direction: 1 | -1): PhotoItem {
  const next = Math.min(MAX_GRAMS, Math.max(MIN_GRAMS, item.grams + direction * GRAM_STEP));
  return recalcItem(item, next);
}

/** Paciente escolheu um alimento da lista para um item sem par (ou para um item novo). */
export function applyFood(item: PhotoItem, food: FoodHit): PhotoItem {
  return recalcItem({
    ...item, name: food.name, food_id: food.id, matched: true,
    kcal_100g: n0(food.kcal_100g), protein_100g: n0(food.protein_100g), carb_100g: n0(food.carb_100g), fat_100g: n0(food.fat_100g),
  });
}

export function newItemFromFood(food: FoodHit, key: string, grams = 100): PhotoItem {
  return applyFood({ key, name: food.name, grams, uncertain: false, matched: false, food_id: null, kcal_100g: 0, protein_100g: 0, carb_100g: 0, fat_100g: 0, kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0 }, food);
}

/** Soma dos itens com par; item sem par ainda não tem número e não entra na conta. */
export function sumItems(items: PhotoItem[]): Macros {
  const s = items.filter((i) => i.matched).reduce((a, i) => ({ kcal: a.kcal + i.kcal, protein_g: a.protein_g + i.protein_g, carb_g: a.carb_g + i.carb_g, fat_g: a.fat_g + i.fat_g }), { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0 });
  return { kcal: r1(s.kcal), protein_g: r1(s.protein_g), carb_g: r1(s.carb_g), fat_g: r1(s.fat_g) };
}

export const totalGrams = (items: PhotoItem[]): number => Math.round(items.reduce((a, i) => a + i.grams, 0));

/** Faixa ±12% do total ajustado. A tela mostra sempre a faixa, nunca um valor exato sozinho. */
export function kcalBand(kcal: number): { min: number; max: number } {
  return { min: Math.round(kcal * (1 - BAND_PCT)), max: Math.round(kcal * (1 + BAND_PCT)) };
}

export const pendingItems = (items: PhotoItem[]): PhotoItem[] => items.filter((i) => !i.matched);
/** Regra mais simples: item sem par bloqueia o salvar até o paciente escolher na lista ou remover. */
export const canSave = (items: PhotoItem[]): boolean => items.length > 0 && pendingItems(items).length === 0;

/** Parte de cada macro nas calorias (4/4/9 kcal por g) — preenche os anéis. */
export function macroShares(m: Macros): { protein: number; carb: number; fat: number } {
  const p = m.protein_g * 4, c = m.carb_g * 4, f = m.fat_g * 9;
  const t = p + c + f;
  if (t <= 0) return { protein: 0, carb: 0, fat: 0 };
  return { protein: p / t, carb: c / t, fat: f / t };
}

/** Resposta da IA → itens da tela (chaves estáveis para a lista). */
export function itemsFromEstimate(res: EstimateResponse): PhotoItem[] {
  return (res.items ?? []).filter((i) => i && typeof i.name === "string" && i.name.trim() !== "").map((i, idx) => {
    const base: PhotoItem = {
      key: `i${idx}`, name: i.name.trim(), grams: Math.min(MAX_GRAMS, Math.max(MIN_GRAMS, Math.round(n0(i.grams)) || 100)),
      uncertain: Boolean(i.uncertain), matched: i.matched === true, food_id: i.food_id ?? null,
      kcal_100g: n0(i.kcal_100g), protein_100g: n0(i.protein_100g), carb_100g: n0(i.carb_100g), fat_100g: n0(i.fat_100g),
      kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0,
    };
    return recalcItem(base);
  });
}

/** Item como vai para food_entries.items (gramas e valores). */
export const savedItem = (i: PhotoItem) => ({
  name: i.name, quantity_text: `${i.grams} g`, grams: i.grams, food_id: i.food_id,
  kcal_100g: i.kcal_100g, protein_100g: i.protein_100g, carb_100g: i.carb_100g, fat_100g: i.fat_100g,
  kcal: i.kcal, protein_g: i.protein_g, carb_g: i.carb_g, fat_g: i.fat_g,
});
