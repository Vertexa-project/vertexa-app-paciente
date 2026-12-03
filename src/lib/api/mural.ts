// Mural da cordada e da comunidade (Quadro #2280, Entrega 4): só texto, tudo por RPC SECURITY DEFINER.
// Do autor só chegam APELIDO, AVATAR e um id opaco (nunca nome, id de paciente ou dado de saúde).
import { supabase } from "@/lib/supabase";

export type MuralScope = "cordada" | "comunidade";
export type ReactionKind = "forca" | "aplauso" | "coracao";
export type ReportReason = "ofensivo" | "spam" | "dado_pessoal" | "outro";
export interface MuralReaction { kind: ReactionKind; count: number; mine: boolean }
export interface MuralItem {
  id: string; scope: MuralScope; body: string; created_at: string; is_mine: boolean;
  author: { handle: string; nickname: string | null; avatar_key: string | null };
  reactions: MuralReaction[];
}
export interface MuralPage { items: MuralItem[]; has_more: boolean; next_before_at: string | null; next_before_id: string | null }
export interface MuralCursor { at: string; id: string }
export interface MuralUnread { community: number; cordadas: Array<{ cordada_id: string; count: number }>; total: number }

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export const listMural = (scope: MuralScope, cordadaId: string | null, cursor?: MuralCursor | null, limit = 20) =>
  rpc<MuralPage>("mural_list", { p_scope: scope, p_cordada: cordadaId, p_before_at: cursor?.at ?? null, p_before_id: cursor?.id ?? null, p_limit: limit });
export const postMural = (scope: MuralScope, cordadaId: string | null, body: string) => rpc<MuralItem>("mural_post", { p_scope: scope, p_cordada: cordadaId, p_body: body });
export const reactMural = (postId: string, kind: ReactionKind) => rpc<{ post_id: string; kind: ReactionKind; on: boolean; reactions: MuralReaction[] }>("mural_react", { p_post: postId, p_kind: kind });
export const deleteMural = (postId: string) => rpc<{ post_id: string; deleted: boolean }>("mural_delete", { p_post: postId });
export const reportMural = (postId: string, reason: ReportReason) => rpc<{ post_id: string; reported: boolean; hidden_for_all: boolean }>("mural_report", { p_post: postId, p_reason: reason });
export const getMuralUnread = () => rpc<MuralUnread>("mural_unread");
export const markMuralRead = (scope: MuralScope, cordadaId: string | null) => rpc<{ read: boolean }>("mural_mark_read", { p_scope: scope, p_cordada: cordadaId });
