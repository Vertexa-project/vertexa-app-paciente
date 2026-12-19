import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MsIcon } from "@/components/icons";
import { previewCordadaInvite, respondCordadaInvite } from "@/lib/api";
import type { InvitePreviewState } from "@/lib/api/cordadas";
import { cordadaErrorMessage } from "@/lib/cordadas";
import { CORDADAS_KEY } from "@/hooks/useCordadas";
import { EXPEDITIONS_HUB_KEY } from "@/hooks/useExpeditions";
import CommunityAvatar from "@/components/cordadas/CommunityAvatar";

const BLOCKED: Record<Exclude<InvitePreviewState, "aberta">, string> = {
  cheia: "Essa cordada já está completa.", encerrada: "Essa cordada já foi encerrada.", fora_da_janela: "Essa expedição não está aberta agora.",
  ja_membro: "Você já faz parte dessa cordada.", ja_sobe: "Você já está subindo essa expedição. Para entrar na cordada, termine ou saia dela antes.",
  indisponivel: "Esse convite não está disponível para você. Confira o link ou peça um novo a quem convidou.",
};

/** Convite por link/código (/expeditions/convite/:codigo): mostra a cordada e deixa aceitar ou recusar. */
export default function CordadaInvite() {
  const { codigo } = useParams<{ codigo: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const preview = useQuery({ queryKey: ["expeditions", "invite-preview", codigo], queryFn: () => previewCordadaInvite(codigo as string), enabled: !!codigo, staleTime: 0, retry: 1, retryDelay: 250 });
  const answer = useMutation({
    mutationFn: (accept: boolean) => respondCordadaInvite(accept, { code: codigo }),
    onSuccess: async (r) => {
      await Promise.all([qc.invalidateQueries({ queryKey: CORDADAS_KEY }), qc.invalidateQueries({ queryKey: EXPEDITIONS_HUB_KEY })]);
      navigate(r.accepted ? `/expeditions/cordada/${r.cordada_id}` : "/expeditions?aba=cordadas", { replace: true });
    },
    onError: (e) => { setError(cordadaErrorMessage(e)); void preview.refetch(); },
  });
  const p = preview.data;
  return (
    <div className="min-h-screen bg-canvas pb-16 overflow-x-hidden">
      <div className="max-w-[430px] mx-auto px-5 pt-14">
        <button type="button" onClick={() => navigate("/expeditions?aba=cordadas")} aria-label="Voltar" className="w-10 h-10 rounded-full bg-surface border border-foreground/5 flex items-center justify-center"><MsIcon name="arrow_back" size={22} className="text-foreground" /></button>
        <h1 className="text-[30px] leading-tight font-display font-bold text-foreground mt-6">Convite para a cordada</h1>
        {preview.isLoading ? <div className="h-48 rounded-3xl bg-foreground/5 animate-pulse mt-6" data-testid="invite-loading" />
          : preview.isError ? <div className="mt-8 text-center"><p className="text-sm text-danger">Não foi possível abrir o convite.</p><button type="button" onClick={() => preview.refetch()} className="mt-3 text-sm text-action-text font-semibold">Tentar de novo</button></div>
          : !p || !p.found || !p.expedition ? <p className="text-sm text-muted-foreground mt-6" data-testid="invite-blocked">{BLOCKED.indisponivel}</p>
          : (
            <div className="rounded-3xl bg-surface border border-foreground/5 p-5 mt-6" data-testid="invite-preview">
              <div className="flex items-center gap-3">
                <CommunityAvatar avatarKey={p.leader?.avatar_key} size={52} />
                <p className="text-sm text-foreground"><span className="font-semibold" data-testid="invite-leader">{p.leader?.nickname ?? "Alguém da sua clínica"}</span> chamou você para subir junto.</p>
              </div>
              <p className="text-2xl font-display font-bold text-foreground mt-5">{p.expedition.title}</p>
              <p className="text-sm text-muted-foreground mt-1">{p.expedition.duration_days} dias · {p.members} de até {p.max_members} pessoas na cordada</p>
              <p className="text-xs text-muted-foreground mt-3">Na cordada, cada um sobe pelo próprio dia cumprido e a equipe vê só quem já subiu hoje. Só apelido e avatar aparecem para o grupo.</p>
              {p.state !== "aberta" ? <p className="text-sm text-diet mt-4" data-testid="invite-blocked">{BLOCKED[p.state]}</p> : (
                <div className="grid grid-cols-2 gap-2 mt-5">
                  <button type="button" disabled={answer.isPending} onClick={() => { setError(null); answer.mutate(false); }} data-testid="invite-decline" className="h-12 rounded-full border border-foreground/15 text-sm font-semibold text-foreground disabled:opacity-60">Agora não</button>
                  <button type="button" disabled={answer.isPending} onClick={() => { setError(null); answer.mutate(true); }} data-testid="invite-accept" className="h-12 rounded-full bg-action text-sm font-semibold text-on-action disabled:opacity-60">{answer.isPending ? "Entrando…" : "Entrar na cordada"}</button>
                </div>
              )}
            </div>
          )}
        {error && <p role="alert" className="text-sm text-danger mt-3">{error}</p>}
      </div>
    </div>
  );
}
