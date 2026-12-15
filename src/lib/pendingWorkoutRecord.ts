// Treino concluído que ainda não chegou ao servidor (sem rede ao terminar). Fica no aparelho, por paciente, e é reenviado
// ao abrir o treino ou quando a rede volta. O clientId garante que reenviar não grava o treino duas vezes.
import type { WorkoutRecordPayload } from "@/lib/workoutRecord";

const KEY_PREFIX = "vertexa.treino-pendente.";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // o servidor só aceita treino dos últimos 7 dias

const key = (userId: string | null | undefined) => KEY_PREFIX + (userId || "anon");
function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function savePending(userId: string | null | undefined, p: WorkoutRecordPayload): void {
  try {
    storage()?.setItem(key(userId), JSON.stringify(p));
  } catch {
    /* sem espaço: o envio direto ainda tenta */
  }
}

export function loadPending(userId: string | null | undefined, now = Date.now()): WorkoutRecordPayload | null {
  const st = storage();
  if (!st) return null;
  try {
    const raw = st.getItem(key(userId));
    if (!raw) return null;
    const p = JSON.parse(raw) as WorkoutRecordPayload;
    const at = Date.parse(p?.completedAt);
    if (!p || typeof p.clientId !== "string" || !Array.isArray(p.sets) || !Number.isFinite(at) || now - at > MAX_AGE_MS) {
      st.removeItem(key(userId));
      return null;
    }
    return p;
  } catch {
    return null;
  }
}

export function clearPending(userId: string | null | undefined): void {
  try {
    storage()?.removeItem(key(userId));
  } catch {
    /* nada a fazer */
  }
}
