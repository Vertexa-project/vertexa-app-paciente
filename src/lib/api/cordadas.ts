// Cordadas (Quadro #2280, Entrega 3): tudo por RPC SECURITY DEFINER. Do colega só chegam APELIDO e AVATAR (nunca nome nem dado de saúde).
import { supabase } from "@/lib/supabase";

export type CordadaStatus = "ativa" | "concluida" | "encerrada" | "desfeita";
export type MemberDay = "subiu" | "protegido" | "nao_subiu" | null;
export interface CordadaLimits { min: number; max: number; weekly_protections: number }
export interface CommunityProfile { nickname: string; avatar_key: string; accepts_invites: boolean; avatars: string[] }
export interface CordadaExpeditionRef { id: string; slug: string; title: string; cover_url: string | null; total_days?: number; duration_days?: number; goal_meters?: number }
export interface CordadaSummary {
  cordada_id: string; status: CordadaStatus; role: "leader" | "member"; expedition: CordadaExpeditionRef; members: number; up_today: number; my_today: MemberDay;
}
export interface CordadaInviteItem {
  invite_id: string; cordada_id: string; created_at: string; expedition: CordadaExpeditionRef; from: { nickname: string | null; avatar_key: string | null }; members: number;
}
export interface MyCordadas { limits: CordadaLimits; profile: CommunityProfile; cordadas: CordadaSummary[]; invites: CordadaInviteItem[] }
export interface CordadaMember {
  member_id: string; nickname: string; avatar_key: string; role: "leader" | "member"; is_me: boolean; today: MemberDay; yesterday: MemberDay;
  can_hold_today: boolean; can_hold_yesterday: boolean; can_cheer: boolean; cheered_today: boolean;
}
export interface CordadaDetailData {
  cordada_id: string; status: CordadaStatus; role: "leader" | "member"; is_leader: boolean; today: string; expedition: CordadaExpeditionRef; invite_code: string | null;
  limits: CordadaLimits; members_count: number; up_today: number; streak: number;
  protection: { week_start: string; available_today: boolean; available_yesterday: boolean; used_this_week: number };
  members: CordadaMember[]; pending_invites: Array<{ invite_id: string; nickname: string; avatar_key: string; created_at: string }>;
}
export interface InvitablePerson { handle: string; nickname: string; avatar_key: string }
export type InvitePreviewState = "aberta" | "cheia" | "encerrada" | "fora_da_janela" | "ja_membro" | "ja_sobe" | "indisponivel";
export interface InvitePreview {
  found: boolean; state: InvitePreviewState; cordada_id?: string; members?: number; max_members?: number;
  expedition?: CordadaExpeditionRef; leader?: { nickname: string | null; avatar_key: string | null };
}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export const getMyCordadas = () => rpc<MyCordadas>("my_cordadas");
export const getCordada = (cordadaId: string) => rpc<CordadaDetailData>("my_cordada", { p_cordada: cordadaId });
export const createCordada = (expeditionId: string) => rpc<{ cordada_id: string; invite_code: string; expedition_id: string }>("create_cordada", { p_expedition: expeditionId });
export const listInvitablePatients = (cordadaId: string, search?: string) => rpc<InvitablePerson[]>("list_invitable_patients", { p_cordada: cordadaId, p_search: search?.trim() || null });
export const inviteToCordada = (cordadaId: string, handle: string) => rpc<{ invite_id: string; nickname: string; avatar_key: string }>("invite_to_cordada", { p_cordada: cordadaId, p_handle: handle });
export const previewCordadaInvite = (code: string) => rpc<InvitePreview>("cordada_invite_preview", { p_code: code });
export const respondCordadaInvite = (accept: boolean, target: { invite?: string; code?: string }) =>
  rpc<{ accepted: boolean; cordada_id: string; expedition_id?: string }>("respond_cordada_invite", { p_accept: accept, p_invite: target.invite ?? null, p_code: target.code ?? null });
export const leaveCordada = (cordadaId: string) => rpc<{ left: boolean }>("leave_cordada", { p_cordada: cordadaId });
export const holdRope = (cordadaId: string, memberId: string, day?: string) => rpc<{ protected: boolean; day: string; completed: boolean; streak: number }>("hold_rope", { p_cordada: cordadaId, p_member: memberId, p_day: day ?? null });
export const sendCordadaIncentive = (cordadaId: string, memberId: string) => rpc<{ sent: boolean; total_sent: number }>("send_cordada_incentive", { p_cordada: cordadaId, p_member: memberId });
export const updateCommunityProfile = (p: { nickname?: string; avatarKey?: string; acceptsInvites?: boolean }) =>
  rpc<CommunityProfile>("update_community_profile", { p_nickname: p.nickname ?? null, p_avatar_key: p.avatarKey ?? null, p_accepts_invites: p.acceptsInvites ?? null });
