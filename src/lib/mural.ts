// Mural (Quadro #2280, E4). PURO: reações, motivos de denúncia, limites e mensagens de erro. As regras (500 caracteres, 5 por minuto,
// 3 denúncias, filtro de telefone/e-mail/link) são do SERVIDOR; aqui só se apresenta e se avisa antes quando dá.
import type { MuralReaction, ReactionKind, ReportReason } from "@/lib/api/mural";
import type { MsIconName } from "@/components/icons/msPaths";

export const MURAL_MAX_CHARS = 500;

/** Conjunto fixo de reações (mesmo do servidor: private.mural_reaction_kinds). Ícones Material Symbols, nunca emoji. */
export const REACTIONS: ReadonlyArray<{ kind: ReactionKind; label: string; icon: MsIconName }> = [
  { kind: "forca", label: "Força", icon: "bolt" },
  { kind: "aplauso", label: "Aplauso", icon: "celebration" },
  { kind: "coracao", label: "Coração", icon: "favorite" },
];

export const REPORT_REASONS: ReadonlyArray<{ reason: ReportReason; label: string }> = [
  { reason: "ofensivo", label: "Ofensiva ou desrespeitosa" },
  { reason: "spam", label: "Propaganda ou spam" },
  { reason: "dado_pessoal", label: "Mostra dado pessoal" },
  { reason: "outro", label: "Outro motivo" },
];

/** Reação de um tipo (sempre existe: o servidor devolve os 3 tipos). */
export function reactionOf(reactions: MuralReaction[], kind: ReactionKind): MuralReaction {
  return reactions.find((r) => r.kind === kind) ?? { kind, count: 0, mine: false };
}

export function bodyProblem(text: string): string | null {
  const t = text.trim();
  if (t.length === 0) return "Escreva uma mensagem.";
  if (t.length > MURAL_MAX_CHARS) return `No máximo ${MURAL_MAX_CHARS} caracteres.`;
  return null;
}

/** "agora", "há 5 min", "há 3 h", "ontem" ou "03/12". */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const s = Math.max(0, Math.floor((now - t) / 1000));
  if (s < 60) return "agora";
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  if (s < 172800) return "ontem";
  const d = new Date(t);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Mensagem amigável para o `hint` das RPCs do mural. */
export function muralErrorMessage(err: unknown): string {
  const hint = (err as { hint?: string } | null)?.hint;
  switch (hint) {
    case "BODY_EMPTY": return "Escreva uma mensagem.";
    case "BODY_TOO_LONG": return `Mensagem longa demais: no máximo ${MURAL_MAX_CHARS} caracteres.`;
    case "BODY_PII": return "Não coloque telefone, e-mail ou link na mensagem.";
    case "RATE_LIMIT": return "Você enviou muitas mensagens em pouco tempo. Espere um minuto e tente de novo.";
    case "CORDADA_CLOSED": return "Essa cordada foi encerrada: o mural fica só para leitura.";
    case "NOT_MEMBER": return "Você não faz parte dessa cordada.";
    case "EXPEDITIONS_OFF": return "Expedições ainda não estão ativas na sua clínica.";
    case "POST_NOT_FOUND": return "Essa mensagem não está mais disponível.";
    case "NOT_AUTHOR": return "Só quem escreveu pode apagar a mensagem.";
    case "OWN_POST": return "Você não pode denunciar a sua própria mensagem.";
    default: return "Não foi possível concluir agora. Tente de novo.";
  }
}
