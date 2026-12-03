// Mapas de ícone (Quadro #2279, PDF "Ícones do app (Material Symbols)"): o banco e o código antigo
// guardam emoji; a tela mostra o Material Symbol pelo código/slug, sem depender do emoji gravado.
import type { MsIconName } from "@/components/icons";

/** Conquistas (tabela achievements.code) + o marco "Início do acompanhamento" da Jornada. */
export const ACHIEVEMENT_ICON: Record<string, MsIconName> = {
  onboarding: "celebration",
  first_workout: "fitness_center",
  first_weight: "monitor_weight",
  first_photo: "photo_camera",
  first_meal_day: "nutrition",
  first_activity: "directions_run",
  first_supplement: "pill",
  streak_7: "local_fire_department",
  streak_14: "local_fire_department",
  streak_30: "trophy",
  weight_3kg: "scale",
  weight_5kg: "target",
  weight_target: "award_star",
};

export function achievementIcon(code: string): MsIconName {
  return ACHIEVEMENT_ICON[code] ?? "trophy";
}

/** Fases da Jornada, na ordem do app (Fase 1 a 5 do PDF). */
export const PHASE_ICON: Record<string, MsIconName> = {
  inicio: "eco",
  constancia_inicial: "local_fire_department",
  acompanhamento_ativo: "trending_up",
  revisao_progresso: "monitoring",
  manutencao: "trophy",
};

/** Atividades complementares (activityModalities.slug). */
export const ACTIVITY_ICON: Record<string, MsIconName> = {
  corrida: "directions_run",
  caminhada: "directions_walk",
  ciclismo: "directions_bike",
  natacao: "pool",
  jiujitsu: "sports_martial_arts",
  tenis: "sports_tennis",
  cardio: "cardiology",
  outra: "sprint",
};

export function activityIcon(slug: string): MsIconName {
  return ACTIVITY_ICON[slug] ?? "sprint";
}

/** Avisos automáticos da Home (adherenceEngine.getAutoActions). */
export const AUTO_ACTION_ICON: Record<string, MsIconName> = {
  retake: "warning",
  positive: "local_fire_department",
  incentive: "bolt",
  photo_reminder: "photo_camera",
};
