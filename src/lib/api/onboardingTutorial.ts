import { supabase } from "@/lib/supabase";
import { youtubeEmbedUrl } from "@/lib/onboarding/youtube";

/** Vídeo do tutorial (cartão 1087; link do YouTube no cartão 2578). O admin da plataforma publica na web. */
const TUTORIAL_BUCKET = "onboarding-tutorials";
const AUDIENCE = "patient";

export interface TutorialVideo {
  title: string;
  kind: "file" | "youtube";
  /** `src` do `<video>` (arquivo) ou do `<iframe>` (YouTube). */
  src: string;
}

interface VideoRow {
  title: string | null;
  video_path: string | null;
  video_url: string | null;
}

/** Linha do banco → vídeo para tocar (link do YouTube vale mais que arquivo). Sem nada válido, null. */
export function toTutorialVideo(row: VideoRow | undefined | null, publicUrlOf: (path: string) => string): TutorialVideo | null {
  if (!row) return null;
  const title = row.title ?? "";
  const embed = youtubeEmbedUrl(row.video_url);
  if (embed) return { title, kind: "youtube", src: embed };
  if (row.video_path) return { title, kind: "file", src: publicUrlOf(row.video_path) };
  return null;
}

export async function getMyTutorialVideo(): Promise<TutorialVideo | null> {
  const { data, error } = await supabase.rpc("get_my_tutorial_video", { p_audience: AUDIENCE });
  if (error) throw error;
  const row = (Array.isArray(data) ? data[0] : data) as VideoRow | undefined;
  return toTutorialVideo(row, (path) => supabase.storage.from(TUTORIAL_BUCKET).getPublicUrl(path).data.publicUrl);
}

/** Última versão do passo a passo que o paciente já viu (0 = nunca viu). */
export async function getMyTourSeenVersion(): Promise<number> {
  const { data, error } = await supabase.rpc("get_my_tour_seen_version", { p_audience: AUDIENCE });
  if (error) throw error;
  return typeof data === "number" ? data : 0;
}

export async function markTourSeen(version: number): Promise<void> {
  const { error } = await supabase.rpc("mark_my_tour_seen", { p_audience: AUDIENCE, p_version: version });
  if (error) throw error;
}
