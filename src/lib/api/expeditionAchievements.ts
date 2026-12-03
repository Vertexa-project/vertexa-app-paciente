// Selos e medalhas (Quadro #2280, E2): leitura e "visto" só por RPC SECURITY DEFINER. O servidor concede; o app só mostra.
import { supabase } from "@/lib/supabase";

export interface AchievementRow { kind: "selo" | "medalha"; key: string; nivel: number; bonus_meters: number; conquistado_em: string; visto_em: string | null }
export interface MyAchievements {
  enabled: boolean;
  items: AchievementRow[];
  /** id → [atual, total] para a barra das medalhas ainda não ganhas */
  progress: Record<string, [number, number]>;
  /** já houve animação de medalha hoje (visto_em de hoje): as demais viram aviso */
  medal_animated_today: boolean;
  altitude: { days: number; bonus: number; total: number } | null;
}

export async function getMyAchievements(): Promise<MyAchievements | null> {
  const { data, error } = await supabase.rpc("my_achievements");
  if (error) throw error;
  if (!data) return null;
  const d = data as Partial<MyAchievements>;
  if (!d.enabled) return { enabled: false, items: [], progress: {}, medal_animated_today: false, altitude: null };
  return {
    enabled: true,
    items: Array.isArray(d.items) ? d.items : [],
    progress: d.progress && typeof d.progress === "object" ? d.progress : {},
    medal_animated_today: !!d.medal_animated_today,
    altitude: d.altitude ?? null,
  };
}

/** Grava visto_em das conquistas que o paciente acabou de ver (idempotente no servidor). */
export async function markAchievementsSeen(keys: string[]): Promise<string[]> {
  if (keys.length === 0) return [];
  const { data, error } = await supabase.rpc("mark_achievements_seen", { p_keys: keys });
  if (error) throw error;
  return ((data as { marked?: string[] } | null)?.marked) ?? [];
}
