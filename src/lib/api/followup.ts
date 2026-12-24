// Acompanhamento da clínica (Quadro #3428, C20): a pergunta "como está indo" e a opção de receber ou parar mensagens.
import { supabase } from "@/lib/supabase";

export type FollowupAnswer = "bem" | "mais_ou_menos" | "com_dificuldade";
export interface FollowupMe {
  available: boolean;
  consent: boolean | null;
  clinic_name: string;
  question: { send_id: string } | null;
}

export async function getMyFollowup(): Promise<FollowupMe> {
  const { data, error } = await supabase.rpc("followup_me" as never);
  if (error) throw error;
  return data as unknown as FollowupMe;
}
export async function replyFollowup(sendId: string, answer: FollowupAnswer): Promise<void> {
  const { error } = await supabase.rpc("followup_reply" as never, { p_send: sendId, p_answer: answer } as never);
  if (error) throw error;
}
export async function setMyFollowupConsent(granted: boolean): Promise<void> {
  const { error } = await supabase.rpc("followup_my_consent" as never, { p_granted: granted } as never);
  if (error) throw error;
}
