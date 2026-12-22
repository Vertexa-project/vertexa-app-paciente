// Plano alimentar 5.1 (Quadro #3429): tipos puros do modelo que as telas usam.
export interface ItemRow {
  name: string;
  quantity: number | null;
  unit: string | null;
  gramsPerUnit: number | null;
  /** Valores por 100 g vindos da calculadora; null = item sem valor (nunca vira 0). */
  kcal100: number | null;
  protein100: number | null;
  carb100: number | null;
  fat100: number | null;
  optional: boolean;
}

export interface PlanOption {
  /** 1 = a própria refeição. */
  index: number;
  /** "B1", "A2"… ou "Op. 3" quando o plano antigo não traz código. */
  code: string;
  name: string;
  /** kcal declarado no plano (null se o plano não traz). */
  kcal: number | null;
  textItems: string[];
  items: ItemRow[];
}

export interface PlanMeal { id: string; time: string; name: string; options: PlanOption[]; notes?: string; complement?: boolean }

export interface Plan51 {
  title: string;
  notes?: string;
  target: { kcal: number | null; protein_g: number | null; carb_g: number | null; fat_g: number | null };
  meals: PlanMeal[];
}

export interface Macros { kcal: number; protein_g: number; carb_g: number; fat_g: number }

/** Registro de meal_logs. optionIndex null = opção 1. portion 0 = pulei. */
export interface LogRow { mealId: string; optionIndex: number | null; portion: number; consumedAt?: string | null }

/** Registro livre (food_entries). */
export interface EntryRow {
  id?: string; mealId: string | null; kcal: number; protein_g: number; carb_g: number; fat_g: number;
  source?: string; eatenTime?: string | null; note?: string | null; mealSlot?: string | null;
}

export const PORTIONS = [0.5, 1, 1.5] as const;
