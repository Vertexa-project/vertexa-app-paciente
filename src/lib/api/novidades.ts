// Novidades da clínica (Quadro #3017, Entrega 4): avisos que a equipe publica no painel. Leitura direta da tabela public.clinic_announcements;
// a RLS entrega só os PUBLICADOS e não arquivados da clínica do paciente (nunca de outra clínica).
import { supabase } from "@/lib/supabase";

export interface ClinicAnnouncement { id: string; title: string; body: string; pinned: boolean; published_at: string }
export interface AnnouncementsPage { items: ClinicAnnouncement[]; hasMore: boolean }

/** Tamanho da página do app: pouco por vez, o resto no «Ver mais». */
export const ANNOUNCEMENTS_PAGE_SIZE = 10;

/** Fixados primeiro, depois os mais novos. Pede uma linha a mais só para saber se há próxima página. */
export async function listAnnouncements(offset = 0, pageSize = ANNOUNCEMENTS_PAGE_SIZE): Promise<AnnouncementsPage> {
  const { data, error } = await supabase
    .from("clinic_announcements")
    .select("id, title, body, pinned, published_at")
    .order("pinned", { ascending: false })
    .order("published_at", { ascending: false })
    .order("id", { ascending: true })
    .range(offset, offset + pageSize);
  if (error) throw error;
  const rows = (data ?? []) as ClinicAnnouncement[];
  return { items: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
}
