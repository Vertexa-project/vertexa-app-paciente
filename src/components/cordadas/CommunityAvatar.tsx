import { AvatarImage } from "@/components/avatar/AvatarImage";
import { avatarOf } from "@/lib/cordadas";

/** Avatar de comunidade: só o mascote escolhido (nunca foto nem nome). Sem desenho (águia/capivara antigas): o emoji de antes. */
export default function CommunityAvatar({ avatarKey, size = 44, className = "" }: { avatarKey: string | null | undefined; size?: number; className?: string }) {
  const a = avatarOf(avatarKey);
  return (
    <span data-avatar={a.key} role={a.src ? undefined : "img"} aria-label={a.src ? undefined : a.label}
      className={`shrink-0 inline-flex items-center justify-center overflow-hidden rounded-full ${className}`}
      style={{ width: size, height: size, backgroundColor: `${a.color}33`, border: `2px solid ${a.color}`, fontSize: Math.round(size * 0.5) }}>
      {a.src ? <AvatarImage avatarKey={a.key} label={a.label} size={size - 4} /> : a.emoji}
    </span>
  );
}
