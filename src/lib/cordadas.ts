// Cordadas (Quadro #2280, E3). PURO: avatar, link de convite, texto do WhatsApp, rótulos e mensagens de erro. As regras (2 a 4, 1 proteção por semana,
// quem pode segurar quem) são do SERVIDOR; a tela só apresenta o que ele devolveu.
import type { MemberDay } from "@/lib/api/cordadas";
import { AVATAR_ANIMALS } from "@/lib/avatar/avatarPick";

type CommunityAvatarDef = { key: string; label: string; color: string; src: string | null; emoji?: string };
const RING = ["#FE4927", "#B07A4B", "#6C7A99", "#C9A227", "#E2762D", "#8C6BC8", "#D9A441", "#7A8F5A"];
/** Mascotes de comunidade: os mesmos 19 do perfil (private.community_avatar_ok aceita os 19 + águia e capivara antigas). */
export const AVATARS: ReadonlyArray<CommunityAvatarDef> = AVATAR_ANIMALS.map((a, i) => ({ key: a.key, label: a.label, color: RING[i % RING.length], src: a.src }));
/** Quem já tinha águia ou capivara continua válido no banco; sem desenho novo, aparecem com o emoji de antes (não são oferecidas na escolha). */
const LEGACY: ReadonlyArray<CommunityAvatarDef> = [
  { key: "aguia", emoji: "🦅", label: "Águia", color: "#C9A227", src: null },
  { key: "capivara", emoji: "🦫", label: "Capivara", color: "#7A8F5A", src: null },
];
export function avatarOf(key: string | null | undefined): CommunityAvatarDef { return AVATARS.find((a) => a.key === key) ?? LEGACY.find((a) => a.key === key) ?? AVATARS.find((a) => a.key === "tigre")!; }

/** Link que abre o convite no app do paciente. */
export function inviteLink(origin: string, code: string): string { return `${origin.replace(/\/$/, "")}/expeditions/convite/${encodeURIComponent(code)}`; }

export function inviteMessage(expeditionTitle: string, link: string, code: string): string {
  return `Vem subir comigo na cordada da ${expeditionTitle}, no Vertexa! Abra o convite: ${link} (ou use o código ${code}).`;
}
export function whatsappUrl(message: string): string { return `https://wa.me/?text=${encodeURIComponent(message)}`; }

export type ShareOutcome = "shared" | "cancelled" | "unsupported";
/** navigator.share quando existe; cancelar a folha do sistema não é erro. */
export async function shareInvite(message: string, link: string, nav: Pick<Navigator, "share"> | undefined = typeof navigator !== "undefined" ? navigator : undefined): Promise<ShareOutcome> {
  if (!nav?.share) return "unsupported";
  try { await nav.share({ title: "Convite para a cordada", text: message, url: link }); return "shared"; } catch (e) { return (e as { name?: string })?.name === "AbortError" ? "cancelled" : "unsupported"; }
}

export function dayLabel(d: MemberDay): string { return d === "subiu" ? "Subiu hoje" : d === "protegido" ? "Protegido" : d === "nao_subiu" ? "Ainda não subiu" : "—"; }

/** "2 de 3 já subiram" */
export function upText(up: number, total: number): string { return `${up} de ${total} ${up === 1 ? "já subiu" : "já subiram"}`; }

export function streakText(n: number): string { return n <= 0 ? "Sem sequência ainda" : n === 1 ? "1 dia seguido da cordada" : `${n} dias seguidos da cordada`; }

export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 24;
export function nicknameProblem(v: string): string | null {
  const t = v.trim();
  if (t.length < NICKNAME_MIN) return `Use pelo menos ${NICKNAME_MIN} letras.`;
  if (t.length > NICKNAME_MAX) return `No máximo ${NICKNAME_MAX} caracteres.`;
  if (/[@/<>\\]/.test(t)) return "Sem @, barras ou sinais de link.";
  return null;
}

/** Mensagem amigável para o `hint` das RPCs da cordada. */
export function cordadaErrorMessage(err: unknown): string {
  const hint = (err as { hint?: string } | null)?.hint;
  switch (hint) {
    case "ALREADY_JOINED": return "Você já está subindo essa expedição (sozinho ou em outra cordada).";
    case "ALREADY_MEMBER": return "Você já faz parte dessa cordada.";
    case "CORDADA_FULL": return "Essa cordada já está completa.";
    case "CORDADA_CLOSED": return "Essa cordada já foi encerrada.";
    case "OTHER_CLINIC": case "NOT_FOUND": return "Esse convite não está disponível para você.";
    case "EXPEDITIONS_OFF": return "Expedições ainda não estão ativas na sua clínica.";
    case "NOT_OPEN": return "Essa expedição não está aberta agora.";
    case "MODE_NOT_ALLOWED": case "MODE_NOT_AVAILABLE": return "Essa expedição não aceita esse jeito de subir.";
    case "DUPLICATE_INVITE": return "Você já convidou essa pessoa.";
    case "INVITE_DECLINED": return "Essa pessoa recusou o convite dessa cordada.";
    case "NOT_ACCEPTING": return "Essa pessoa não está aceitando convites.";
    case "ALREADY_RESPONDED": return "Esse convite já foi respondido.";
    case "WEEK_LIMIT": return "A proteção desta semana já foi usada pela cordada.";
    case "HOLDER_MUST_CLIMB": return "Só quem já cumpriu o dia pode segurar a corda.";
    case "NOT_NEEDED": return "Essa pessoa já subiu nesse dia.";
    case "ALREADY_PROTECTED": return "Esse dia já está protegido.";
    case "ALREADY_SENT": return "Você já deu força para essa pessoa hoje.";
    case "NICKNAME_TAKEN": return "Já existe alguém com esse apelido na sua clínica. Escolha outro.";
    case "NICKNAME_INVALID": return "Apelido inválido. Use de 2 a 24 caracteres, sem @ ou barras.";
    case "NOT_LEADER": return "Só quem criou a cordada pode convidar.";
    default: return "Não foi possível agora. Tente de novo.";
  }
}
