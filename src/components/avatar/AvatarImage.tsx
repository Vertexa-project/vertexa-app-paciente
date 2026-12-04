import { avatarSrc, avatarSrc2x } from "@/lib/avatar/avatarPick";

/** Desenho do mascote (WebP com fundo transparente): 160 px e 384 px no srcset; tamanho fixo para a tela não pular. */
export function AvatarImage({ avatarKey, label, size, className }: { avatarKey: string; label: string; size: number; className?: string }) {
  return (
    <img
      src={avatarSrc(avatarKey)}
      srcSet={`${avatarSrc(avatarKey)} 160w, ${avatarSrc2x(avatarKey)} 384w`}
      sizes={`${size}px`}
      alt={label}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      draggable={false}
      className={className ?? "block h-full w-full object-contain"}
    />
  );
}
