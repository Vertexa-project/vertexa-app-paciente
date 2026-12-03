import { avatarOf } from "@/lib/cordadas";

/** Avatar de comunidade: só o mascote escolhido (nunca foto nem nome). */
export default function CommunityAvatar({ avatarKey, size = 44, className = "" }: { avatarKey: string | null | undefined; size?: number; className?: string }) {
  const a = avatarOf(avatarKey);
  return (
    <span role="img" aria-label={a.label} data-avatar={a.key} className={`shrink-0 inline-flex items-center justify-center rounded-full ${className}`}
      style={{ width: size, height: size, backgroundColor: `${a.color}33`, border: `2px solid ${a.color}`, fontSize: Math.round(size * 0.5) }}>{a.emoji}</span>
  );
}
