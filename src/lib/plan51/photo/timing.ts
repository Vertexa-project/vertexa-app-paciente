// Tempo do toque no disparo até o resultado na tela (alvo < 8 s). Fica em window.__photoTimings para conferência e vai ao console.
export const TARGET_MS = 8000;
export interface PhotoTiming { compressMs: number; uploadMs: number; estimateMs: number; totalMs: number; ok: boolean }

export function recordTiming(t: PhotoTiming): void {
  try {
    const w = window as unknown as { __photoTimings?: PhotoTiming[] };
    (w.__photoTimings ??= []).push(t);
    console.info(`[foto] toque→resultado ${t.totalMs} ms (comprimir ${t.compressMs}, enviar ${t.uploadMs}, ler ${t.estimateMs})${t.totalMs > TARGET_MS ? " — acima do alvo de 8 s" : ""}`);
  } catch { /* só diagnóstico */ }
}
