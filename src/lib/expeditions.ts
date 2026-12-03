// Expedições (Quadro #2280, Entrega 1). PURO: níveis, montanha, filtros e textos. A conta de metros e o "dia cumprido" são do SERVIDOR
// (RPCs my_expeditions_hub / expedition_today / claim_expedition_day); aqui só se apresenta o que o servidor devolveu.
import type { ExpeditionCatalogItem } from "@/lib/api/expeditions";

export const EXP_COLORS = { bg: "#0B0B0C", surface: "#161618", orange: "#FE4927", altitude: "#FFB547", done: "#34C77B", rope: "#5B8CFF" } as const;
export const DAY_METERS = 100;
export const SUMMIT_METERS = 8848;

/** Mesmos limiares da função private.expedition_level_info (migration 20261203100000). */
export const EXP_LEVELS = [
  { index: 0, name: "Base", floor: 0 },
  { index: 1, name: "Acampamento 1", floor: 300 },
  { index: 2, name: "Acampamento 2", floor: 1000 },
  { index: 3, name: "Acampamento 3", floor: 2000 },
  { index: 4, name: "Acampamento 4", floor: 4000 },
  { index: 5, name: "Acampamento 5", floor: 6000 },
  { index: 6, name: "Cume", floor: SUMMIT_METERS },
] as const;

export interface LevelView { index: number; name: string; floor: number; nextName: string | null; nextFloor: number | null; remaining: number; progress: number }

export function levelFor(altitude: number): LevelView {
  const alt = Math.max(0, Math.floor(Number.isFinite(altitude) ? altitude : 0));
  let cur: (typeof EXP_LEVELS)[number] = EXP_LEVELS[0];
  for (const l of EXP_LEVELS) if (alt >= l.floor) cur = l;
  const next = EXP_LEVELS.find((l) => l.floor > alt) ?? null;
  const span = next ? next.floor - cur.floor : 1;
  return { index: cur.index, name: cur.name, floor: cur.floor, nextName: next?.name ?? null, nextFloor: next?.floor ?? null, remaining: next ? next.floor - alt : 0, progress: next ? (alt - cur.floor) / span : 1 };
}

/** "1.840 m" */
export function fmtM(n: number): string {
  const v = Math.max(0, Math.round(Number.isFinite(n) ? n : 0));
  return `${v.toLocaleString("pt-BR")} m`;
}

/** Texto sob a barra da altitude: "160 m para o Acampamento 3" / "Você chegou ao Cume". */
export function nextLevelText(altitude: number): string {
  const l = levelFor(altitude);
  return l.nextName ? `${fmtM(l.remaining)} para o ${l.nextName}` : "Você chegou ao Cume";
}

// Perfil da montanha da tela do dia (viewBox 350 × 190): da base à esquerda até a bandeira no cume.
export const MOUNTAIN_ROUTE: ReadonlyArray<readonly [number, number]> = [[8, 150], [40, 128], [70, 118], [100, 128], [135, 92], [170, 100], [205, 72], [245, 46], [290, 22]];

/** Ponto da rota para uma fração de 0 a 1 do caminho (interpolação por comprimento). */
export function mountainPoint(fraction: number): { x: number; y: number } {
  const f = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0));
  const segs = MOUNTAIN_ROUTE.slice(1).map((p, i) => ({ a: MOUNTAIN_ROUTE[i], b: p, len: Math.hypot(p[0] - MOUNTAIN_ROUTE[i][0], p[1] - MOUNTAIN_ROUTE[i][1]) }));
  const total = segs.reduce((s, x) => s + x.len, 0);
  let dist = f * total;
  for (const s of segs) {
    if (dist <= s.len) { const t = s.len === 0 ? 0 : dist / s.len; return { x: s.a[0] + (s.b[0] - s.a[0]) * t, y: s.a[1] + (s.b[1] - s.a[1]) * t }; }
    dist -= s.len;
  }
  const last = MOUNTAIN_ROUTE[MOUNTAIN_ROUTE.length - 1];
  return { x: last[0], y: last[1] };
}

export function progressFraction(meters: number, goal: number): number {
  return goal > 0 ? Math.min(1, Math.max(0, meters / goal)) : 0;
}

export type CatalogFilter = "todas" | "clinica" | "solo" | "cordada" | "7dias";
export const CATALOG_FILTERS: ReadonlyArray<{ key: CatalogFilter; label: string }> = [
  { key: "todas", label: "Todas" }, { key: "clinica", label: "Da clínica" }, { key: "solo", label: "Solo" }, { key: "cordada", label: "Em cordada" }, { key: "7dias", label: "7 dias" },
];

export function filterCatalog(items: ExpeditionCatalogItem[], f: CatalogFilter): ExpeditionCatalogItem[] {
  switch (f) {
    case "clinica": return items.filter((e) => e.from_clinic);
    case "solo": return items.filter((e) => e.mode !== "cordada");
    case "cordada": return items.filter((e) => e.mode !== "solo");
    case "7dias": return items.filter((e) => e.duration_days <= 7);
    default: return items;
  }
}

/** Divide o catálogo nas faixas da tela Explorar: destaque (temporada aberta), próximas temporadas e sempre disponíveis. */
export function groupCatalog(items: ExpeditionCatalogItem[]) {
  const season = items.filter((e) => e.kind === "temporada" || e.kind === "clinica");
  const featured = season.find((e) => e.status === "aberta") ?? null;
  const openNow = season.filter((e) => e.status === "aberta" && e.id !== featured?.id);
  const upcoming = season.filter((e) => e.status === "em_breve" && e.id !== featured?.id);
  const always = items.filter((e) => e.kind === "sempre" || e.kind === "coletiva");
  return { featured, openNow, upcoming, always };
}

/** Quanto falta para o servidor considerar o dia cumprido (metade do previsto, arredondando para cima). */
export function tasksMissing(planned: number, done: number): number {
  return Math.max(0, Math.ceil(planned / 2) - done);
}

function dm(iso: string): string { const [, m, d] = iso.split("-"); return `${d}/${m}`; }

/** Selo de situação do cartão: "Começa amanhã", "Começa em 12/01", "Aberta", "Em cordada"... */
export function statusBadge(e: ExpeditionCatalogItem, today: string): string | null {
  if (e.status === "em_breve" && e.window_start) {
    const t = new Date(`${today}T12:00:00`); t.setDate(t.getDate() + 1);
    const tomorrow = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    return e.window_start === tomorrow ? "Começa amanhã" : `Começa em ${dm(e.window_start)}`;
  }
  if (e.status === "encerrada") return "Encerrada";
  if (e.mode === "cordada") return "Em cordada";
  return e.window_start ? "Aberta" : null;
}

export function modeLabel(mode: ExpeditionCatalogItem["mode"]): string {
  return mode === "solo" ? "solo" : mode === "cordada" ? "em cordada" : "solo ou em cordada";
}

/** Quem pode entrar agora: aberta e ainda não subindo (solo e/ou cordada, conforme o modo da expedição). */
export function canJoin(e: ExpeditionCatalogItem): boolean {
  return e.status === "aberta" && !e.joined;
}
/** Formas de subir que a expedição aceita. */
export function joinModes(e: ExpeditionCatalogItem): { solo: boolean; cordada: boolean } {
  return { solo: e.mode !== "cordada", cordada: e.mode !== "solo" };
}

/** Mensagem amigável para as recusas do servidor (o `hint` vem da RPC). */
export function joinErrorMessage(err: unknown): string {
  const hint = (err as { hint?: string } | null)?.hint;
  switch (hint) {
    case "OTHER_CLINIC": return "Essa expedição é de outra clínica.";
    case "EXPEDITIONS_OFF": return "Expedições ainda não estão ativas na sua clínica.";
    case "NOT_OPEN": return "Essa expedição não está aberta agora.";
    case "ALREADY_JOINED": return "Você já está subindo essa expedição.";
    case "MODE_NOT_AVAILABLE":
    case "MODE_NOT_ALLOWED": return "Essa expedição não aceita esse jeito de subir. Escolha outro.";
    default: return "Não foi possível entrar agora. Tente de novo.";
  }
}
