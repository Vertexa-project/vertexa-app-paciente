// Opção sugerida por refeição ("Usar estas opções hoje", Tela 7): só no aparelho, por paciente e por dia. Nada vai ao banco.
import type { Chosen } from "./dayTotals";

const key = (patientId: string, day: string) => `vtx:plan51:opcoes:${patientId}:${day}`;

export function loadSuggested(patientId: string, day: string): Chosen {
  try {
    const raw = JSON.parse(localStorage.getItem(key(patientId, day)) ?? "{}");
    const out: Chosen = {};
    if (raw && typeof raw === "object") for (const [k, v] of Object.entries(raw)) if (typeof v === "number" && v >= 1) out[k] = v;
    return out;
  } catch { return {}; }
}

export function saveSuggested(patientId: string, day: string, chosen: Chosen): void {
  try { localStorage.setItem(key(patientId, day), JSON.stringify(chosen)); } catch { /* sem armazenamento: vale só nesta tela */ }
}
