import { MEALS, B1_ITEMS } from "@/lib/plan51/fixtures";

// Supabase de mentira em memória, só para os testes do plano 5.1: tabelas como arrays, filtros simples e registro de toda gravação.
type Row = Record<string, unknown>;
export interface Write { op: "insert" | "update" | "delete" | "upsert"; table: string; row?: Row }

const state: { tables: Record<string, Row[]>; writes: Write[]; invoke: (name: string, body: unknown) => Promise<{ data: unknown; error: unknown }> } = {
  tables: {}, writes: [], invoke: async () => ({ data: null, error: null }),
};

let seq = 0;
function from(table: string) {
  const filters: ((r: Row) => boolean)[] = [];
  let op: Write["op"] | "select" = "select";
  let payload: Row | undefined;
  const exec = (single: boolean) => {
    const rows = (state.tables[table] ??= []);
    if (op === "insert" || op === "upsert") {
      state.writes.push({ op, table, row: payload });
      rows.push({ id: `row-${++seq}`, consumed_at: new Date().toISOString(), ...payload });
      return { data: null, error: null };
    }
    if (op === "update") { state.writes.push({ op, table, row: payload }); return { data: null, error: null }; }
    if (op === "delete") {
      state.writes.push({ op, table });
      state.tables[table] = rows.filter((r) => !filters.every((f) => f(r)));
      return { data: null, error: null };
    }
    const out = rows.filter((r) => filters.every((f) => f(r)));
    return { data: single ? (out[0] ?? null) : out, error: null };
  };
  const b: Record<string, unknown> = {
    select: () => b, order: () => b, limit: () => b, not: () => b,
    eq: (c: string, v: unknown) => { filters.push((r) => String(r[c]) === String(v)); return b; },
    in: (c: string, vs: unknown[]) => { filters.push((r) => vs.includes(r[c])); return b; },
    gte: (c: string, v: string) => { filters.push((r) => String(r[c]) >= v); return b; },
    lte: (c: string, v: string) => { filters.push((r) => String(r[c]) <= v); return b; },
    insert: (row: Row) => { op = "insert"; payload = row; return b; },
    upsert: (row: Row) => { op = "upsert"; payload = row; return b; },
    update: (row: Row) => { op = "update"; payload = row; return b; },
    delete: () => { op = "delete"; return b; },
    maybeSingle: () => Promise.resolve(exec(true)),
    then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => Promise.resolve(exec(false)).then(res, rej),
  };
  return b;
}

export const fake = {
  client: { from, functions: { invoke: (name: string, opts: { body: unknown }) => state.invoke(name, opts.body) } },
  seed(tables: Record<string, Row[]>) { state.tables = structuredClone(tables); state.writes = []; state.invoke = async () => ({ data: null, error: null }); },
  get tables() { return state.tables; },
  get writes() { return state.writes; },
  onInvoke(fn: typeof state.invoke) { state.invoke = fn; },
};

/** Linhas do plano de teste (fixtures) no formato das tabelas do banco. */
export function planTables(opts: { target?: boolean; logs?: Row[]; noPlan?: boolean } = {}): Record<string, Row[]> {
  if (opts.noPlan) return { nutrition_plans: [], meals: [], meal_option_items: [], meal_logs: [], food_entries: [] };
  return {
    nutrition_plans: [{ id: "np1", patient_id: "pat1", title: "Plano de teste", status: "active", target_kcal: opts.target === false ? null : 1940, target_protein_g: opts.target === false ? null : 145, target_carb_g: opts.target === false ? null : 215, target_fat_g: opts.target === false ? null : 55 }],
    meals: MEALS.map((m, i) => ({
      id: m.id, nutrition_plan_id: "np1", time: m.time, name: m.name, items: m.options[0].textItems, calories: m.options[0].kcal, order_index: i,
      code: m.options[0].code, dish: m.options[0].name,
      options: m.options.slice(1).map((o) => ({ items: o.textItems, calories: o.kcal, code: o.code, name: o.name })),
    })),
    meal_option_items: B1_ITEMS.map((it, k) => ({ meal_id: "m-cafe", option_index: 1, position: k, name: it.name, quantity: it.quantity, unit: it.unit, grams_per_unit: null, kcal_100g: it.kcal100, protein_100g: it.protein100, carb_100g: it.carb100, fat_100g: it.fat100, optional: false })),
    meal_logs: opts.logs ?? [],
    food_entries: [],
  };
}
