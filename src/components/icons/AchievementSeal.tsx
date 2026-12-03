import { MsIcon } from "./MsIcon";
import { achievementIcon } from "@/lib/msIconMaps";

/**
 * Selo de conquista (PDF "Ícones do app", Quadro #2279): desbloqueada = círculo laranja com o ícone
 * preenchido em branco; bloqueada = contorno tracejado cinza com o ícone em contorno cinza.
 */
export default function AchievementSeal({ code, unlocked, size = 48 }: { code: string; unlocked: boolean; size?: number }) {
  const icon = Math.round(size * 0.5);
  return (
    <span
      data-testid="achievement-seal"
      data-seal={unlocked ? "unlocked" : "locked"}
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center rounded-full shrink-0 ${
        unlocked ? "bg-[#FE4927] text-white" : "border-2 border-dashed border-muted-foreground/50 text-muted-foreground"
      }`}
    >
      <MsIcon name={achievementIcon(code)} filled={unlocked} size={icon} />
    </span>
  );
}
