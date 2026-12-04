// Avatar do paciente: 19 mascotes da cliente (9 bichinhos + 10 esportivos 3D, Quadro #2357) + 5 cores de fundo.
// Mesma lista da migration c2357_avatares (constraints do banco). Arquivos: public/avatars/<key>.webp (160 px) e <key>@2x.webp (384 px).
// As 8 keys antigas (raposa..sapo) seguem valendo: quem já escolheu continua com a sua, agora com o desenho novo.
export type AvatarGroup = "bichinhos" | "esportivos";

const pic = (key: string) => `/avatars/${key}.webp`;
const bicho = <K extends string>(key: K, label: string) => ({ key, label, src: pic(key), group: "bichinhos" as AvatarGroup });
const esporte = <K extends string>(key: K, label: string) => ({ key, label, src: pic(key), group: "esportivos" as AvatarGroup });

export const AVATAR_ANIMALS = [
  bicho("raposa", "Raposa"),
  bicho("tigre", "Tigrinho"),
  bicho("panda", "Panda"),
  bicho("coruja", "Coruja"),
  bicho("coala", "Coala"),
  bicho("leao", "Leão"),
  bicho("pinguim", "Pinguim"),
  bicho("sapo", "Sapo"),
  bicho("gatinho", "Gatinho"),
  esporte("gorila", "Gorila · Boxe"),
  esporte("leao_halter", "Leão · Halterofilismo"),
  esporte("tigre_muay", "Tigre · Muay Thai"),
  esporte("urso", "Urso · Academia"),
  esporte("touro", "Touro · CrossFit"),
  esporte("rinoceronte", "Rinoceronte · MMA"),
  esporte("lobo", "Lobo · Corrida"),
  esporte("leoa", "Leoa · Funcional"),
  esporte("leopardo", "Leopardo · Jiu-Jitsu"),
  esporte("onca", "Onça · Jiu-Jitsu"),
] as const;

export const AVATAR_GROUPS: ReadonlyArray<{ id: AvatarGroup; title: string }> = [
  { id: "bichinhos", title: "Bichinhos" },
  { id: "esportivos", title: "Esportivos" },
];

export const AVATAR_BGS = ["#E6F6EE", "#FFEDE8", "#EAF0FD", "#FEF5DC", "#F2F2F0"] as const;

export type AvatarKey = (typeof AVATAR_ANIMALS)[number]["key"];
export type AvatarBg = (typeof AVATAR_BGS)[number];
export type AvatarKind = "photo" | "avatar";

export function isAvatarKey(v: unknown): v is AvatarKey {
  return AVATAR_ANIMALS.some((a) => a.key === v);
}

export function isAvatarBg(v: unknown): v is AvatarBg {
  return typeof v === "string" && (AVATAR_BGS as readonly string[]).includes(v.toUpperCase());
}

/** Valida a escolha; null = inválida (nada é enviado). A cor volta em maiúsculas, como o banco guarda. */
export function normalizeAvatarPick(key: unknown, bg: unknown): { key: AvatarKey; bg: AvatarBg } | null {
  if (!isAvatarKey(key) || !isAvatarBg(bg)) return null;
  return { key, bg: (bg as string).toUpperCase() as AvatarBg };
}

export function avatarInfo(key: AvatarKey) {
  return AVATAR_ANIMALS.find((a) => a.key === key)!;
}

/** Imagem de 160 px (1x) e de 384 px (2x) da key. */
export function avatarSrc(key: string): string { return pic(key); }
export function avatarSrc2x(key: string): string { return `/avatars/${key}@2x.webp`; }

export interface AvatarSource {
  kind?: string | null;
  key?: string | null;
  bg?: string | null;
  avatarPath?: string | null;
  legacyUrl?: string | null;
}

export type AvatarView =
  | { type: "avatar"; key: AvatarKey; bg: AvatarBg; label: string; src: string }
  | { type: "photo" }
  | { type: "initials" };

/** O que mostrar: o escolhido (avatar_kind) se estiver utilizável; senão a outra opção que existir; senão iniciais. */
export function resolveAvatarView(s: AvatarSource): AvatarView {
  const pick = normalizeAvatarPick(s.key, s.bg);
  const hasPhoto = Boolean(s.avatarPath || s.legacyUrl);
  const asAvatar = (): AvatarView | null => (pick ? { type: "avatar", ...pick, label: avatarInfo(pick.key).label, src: avatarInfo(pick.key).src } : null);
  if (s.kind === "avatar") return asAvatar() ?? (hasPhoto ? { type: "photo" } : { type: "initials" });
  if (s.kind === "photo") return hasPhoto ? { type: "photo" } : (asAvatar() ?? { type: "initials" });
  return hasPhoto ? { type: "photo" } : { type: "initials" };
}
