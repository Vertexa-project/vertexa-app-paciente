/**
 * Quando o tutorial da tela de início abre sozinho (Quadro #3297, especificação seções 1 e 6).
 * Guarda no aparelho `installTutorial.status = "done"` e `installTutorial.snoozeUntil`.
 */
export const STORAGE_KEY = "installTutorial";

export interface LocalInstallState {
  status?: "done";
  /** Data (ms) até quando o "Lembrar depois" esconde o tutorial. */
  snoozeUntil?: number;
}

export interface InstallTutorialConfig {
  enabled: boolean;
  snoozeDays: number;
  storeLinks: { ios: string | null; android: string | null };
}

export const DAY_MS = 24 * 60 * 60 * 1000;

type StorageLike = Pick<Storage, "getItem" | "setItem">;

export function readLocalState(storage: StorageLike | undefined): LocalInstallState {
  if (!storage) return {};
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as LocalInstallState;
    const out: LocalInstallState = {};
    if (parsed?.status === "done") out.status = "done";
    if (typeof parsed?.snoozeUntil === "number" && Number.isFinite(parsed.snoozeUntil)) out.snoozeUntil = parsed.snoozeUntil;
    return out;
  } catch {
    return {};
  }
}

function write(storage: StorageLike | undefined, state: LocalInstallState): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* aparelho sem armazenamento (aba privada): só não lembra */
  }
}

export function markDoneLocal(storage: StorageLike | undefined): void {
  write(storage, { ...readLocalState(storage), status: "done" });
}

/** "Lembrar depois" e o X: esconde por `days` dias (0 = volta no próximo acesso). */
export function snoozeLocal(storage: StorageLike | undefined, days: number, now: number): number {
  const until = now + Math.max(0, days) * DAY_MS;
  write(storage, { ...readLocalState(storage), snoozeUntil: until });
  return until;
}

export interface AutoShowInput {
  config: InstallTutorialConfig | null | undefined;
  /** Variante do aparelho (null = computador). */
  hasVariant: boolean;
  standalone: boolean;
  local: LocalInstallState;
  /** O paciente já disse que adicionou em algum aparelho (servidor). */
  serverDone: boolean;
  now: number;
}

/** O tutorial abre sozinho? */
export function shouldAutoShow(i: AutoShowInput): boolean {
  if (!i.config?.enabled) return false;
  if (!i.hasVariant || i.standalone) return false;
  if (i.local.status === "done" || i.serverDone) return false;
  if (typeof i.local.snoozeUntil === "number" && i.now < i.local.snoozeUntil) return false;
  return true;
}

/** O atalho "Adicionar à tela de início" do Perfil aparece? */
export function shortcutVisible(config: InstallTutorialConfig | null | undefined, hasVariant: boolean, standalone: boolean): boolean {
  return Boolean(config?.enabled) && hasVariant && !standalone;
}
