import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MsIcon } from "@/components/icons";
import { createCordada, respondCordadaInvite } from "@/lib/api";
import type { CordadaInviteItem, CordadaSummary, ExpeditionCatalogItem } from "@/lib/api";
import { cordadaErrorMessage, upText } from "@/lib/cordadas";
import { fmtM } from "@/lib/expeditions";
import { CORDADAS_KEY, useMyCordadas } from "@/hooks/useCordadas";
import { EXPEDITIONS_HUB_KEY } from "@/hooks/useExpeditions";
import { useMuralUnread } from "@/hooks/useMural";
import CommunityAvatar from "./CommunityAvatar";
import CommunityProfileSheet from "./CommunityProfileSheet";
import Sheet from "./Sheet";

const STATUS_CHIP: Record<CordadaSummary["status"], string | null> = { ativa: null, concluida: "Chegou ao cume", encerrada: "Encerrada", desfeita: "Desfeita" };

function InviteCard({ inv, onAnswer, busy }: { inv: CordadaInviteItem; onAnswer: (accept: boolean) => void; busy: boolean }) {
  return (
    <div className="rounded-3xl bg-surface border border-water/40 p-4" data-testid="invite-card">
      <div className="flex items-center gap-3">
        <CommunityAvatar avatarKey={inv.from.avatar_key} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground truncate"><span data-testid="invite-from">{inv.from.nickname ?? "Alguém da sua clínica"}</span> convidou você</p>
          <p className="text-xs text-muted-foreground truncate">{inv.expedition.title} · {inv.expedition.duration_days ?? "?"} dias · {inv.members} na cordada</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 mt-3">
        <button type="button" disabled={busy} onClick={() => onAnswer(false)} className="h-11 rounded-full border border-foreground/15 text-sm font-semibold text-foreground disabled:opacity-60">Recusar</button>
        <button type="button" disabled={busy} onClick={() => onAnswer(true)} className="h-11 rounded-full bg-action text-sm font-semibold text-on-action disabled:opacity-60">Aceitar</button>
      </div>
    </div>
  );
}

function CordadaCard({ c, fresh }: { c: CordadaSummary; fresh: number }) {
  const navigate = useNavigate();
  const chip = STATUS_CHIP[c.status];
  return (
    <button type="button" onClick={() => navigate(`/expeditions/cordada/${c.cordada_id}`)} data-testid="cordada-card"
      className="w-full text-left rounded-3xl bg-surface border border-foreground/5 p-4 flex items-center gap-3 active:scale-[0.99] transition-transform">
      <span className="w-12 h-12 rounded-2xl bg-water flex items-center justify-center shrink-0"><MsIcon name="groups" size={26} className="text-foreground" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-display font-bold text-foreground truncate">{c.expedition.title}</span>
        <span className="block text-xs text-muted-foreground">{c.members} {c.members === 1 ? "pessoa" : "pessoas"} · {c.status === "ativa" ? upText(c.up_today, c.members) + " hoje" : chip}</span>
        {fresh > 0 && <span className="block text-xs font-semibold text-action-text mt-0.5" data-testid="cordada-new">{fresh === 1 ? "1 mensagem nova no mural" : `${fresh} mensagens novas no mural`}</span>}
      </span>
      {c.status === "ativa" && (c.my_today === "subiu" || c.my_today === "protegido"
        ? <span className="w-8 h-8 rounded-full bg-done-fill flex items-center justify-center shrink-0" aria-label="Seu dia está cumprido"><MsIcon name="check" size={20} className="text-foreground" /></span>
        : <span className="text-xs font-semibold text-action-text shrink-0">Abrir</span>)}
    </button>
  );
}

function PickExpeditionSheet({ catalog, limitsMax, onClose }: { catalog: ExpeditionCatalogItem[]; limitsMax: number; onClose: () => void }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: (id: string) => createCordada(id),
    onSuccess: async (r) => { await Promise.all([qc.invalidateQueries({ queryKey: CORDADAS_KEY }), qc.invalidateQueries({ queryKey: EXPEDITIONS_HUB_KEY })]); navigate(`/expeditions/cordada/${r.cordada_id}`); },
    onError: (e) => setError(cordadaErrorMessage(e)),
  });
  const eligible = catalog.filter((e) => e.status === "aberta" && e.mode !== "solo" && !e.joined);
  return (
    <Sheet title="Montar uma cordada" onClose={onClose} testId="pick-sheet">
      <p className="text-sm text-muted-foreground -mt-2 mb-3">Escolha a expedição. Você vira a pessoa líder e convida de 1 a {limitsMax - 1} colegas da sua clínica.</p>
      {eligible.length === 0 ? <p className="text-sm text-muted-foreground py-4" data-testid="pick-empty">Não há expedição aberta para subir em cordada agora.</p> : (
        <div className="flex flex-col gap-2">
          {eligible.map((e) => (
            <button key={e.id} type="button" disabled={create.isPending} onClick={() => { setError(null); create.mutate(e.id); }} data-testid="pick-item"
              className="w-full text-left rounded-2xl border border-foreground/10 p-3 flex items-center gap-3 disabled:opacity-60">
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-foreground truncate">{e.title}</span><span className="block text-xs text-muted-foreground">{e.duration_days} dias · {fmtM(e.goal_meters)} até o cume</span></span>
              <MsIcon name="chevron_right" size={22} className="text-muted-foreground shrink-0" />
            </button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-danger mt-3">{error}</p>}
    </Sheet>
  );
}

export default function CordadasTab({ catalog }: { catalog: ExpeditionCatalogItem[] }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useMyCordadas();
  const unread = useMuralUnread();
  const freshBy = (id: string) => unread.data?.cordadas.find((x) => x.cordada_id === id)?.count ?? 0;
  const [profileOpen, setProfileOpen] = useState(false);
  const [pickOpen, setPickOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const answer = useMutation({
    mutationFn: (v: { invite: string; accept: boolean }) => respondCordadaInvite(v.accept, { invite: v.invite }),
    onSuccess: async (r) => {
      await Promise.all([qc.invalidateQueries({ queryKey: CORDADAS_KEY }), qc.invalidateQueries({ queryKey: EXPEDITIONS_HUB_KEY })]);
      if (r.accepted) navigate(`/expeditions/cordada/${r.cordada_id}`);
    },
    onError: (e) => { setError(cordadaErrorMessage(e)); void qc.invalidateQueries({ queryKey: CORDADAS_KEY }); },
  });

  if (isLoading) return <div className="mt-6 flex flex-col gap-3" data-testid="cordadas-loading"><div className="h-24 rounded-3xl bg-foreground/5 animate-pulse" /><div className="h-28 rounded-3xl bg-foreground/5 animate-pulse" /></div>;
  if (isError || !data) return <div className="mt-10 text-center"><p className="text-sm text-danger">Não foi possível carregar as cordadas.</p><button type="button" onClick={() => refetch()} className="mt-3 text-sm text-action-text font-semibold">Tentar de novo</button></div>;

  const { profile, invites, cordadas, limits } = data;
  return (
    <div className="pb-28">
      <button type="button" onClick={() => setProfileOpen(true)} data-testid="profile-card" className="mt-5 w-full rounded-3xl bg-surface border border-foreground/5 p-4 flex items-center gap-3 text-left">
        <CommunityAvatar avatarKey={profile.avatar_key} size={52} />
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] tracking-[0.14em] text-muted-foreground font-semibold uppercase">Seu perfil na cordada</span>
          <span className="block text-base font-display font-bold text-foreground truncate" data-testid="profile-nick">{profile.nickname}</span>
          <span className="block text-xs text-muted-foreground" data-testid="profile-accepts">{profile.accepts_invites ? "Aceita convites" : "Não aceita convites"}</span>
        </span>
        <span className="text-xs font-semibold text-action-text shrink-0">Editar</span>
      </button>

      {invites.length > 0 && (
        <div className="mt-6" data-testid="invites-list">
          <p className="text-[11px] tracking-[0.14em] text-muted-foreground font-semibold uppercase mb-3">Convites para você · {invites.length}</p>
          <div className="flex flex-col gap-3">{invites.map((i) => <InviteCard key={i.invite_id} inv={i} busy={answer.isPending} onAnswer={(accept) => { setError(null); answer.mutate({ invite: i.invite_id, accept }); }} />)}</div>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-danger mt-3">{error}</p>}

      <p className="text-[11px] tracking-[0.14em] text-muted-foreground font-semibold uppercase mt-6 mb-3">{cordadas.length === 0 ? "Suas cordadas" : `Suas cordadas · ${cordadas.length}`}</p>
      {cordadas.length === 0 ? (
        <div className="rounded-3xl bg-surface border border-foreground/5 p-6 text-center" data-testid="cordadas-empty">
          <MsIcon name="groups" size={36} className="text-water mx-auto mb-2" />
          <p className="text-sm font-semibold text-foreground">Ninguém sobe sozinho</p>
          <p className="text-xs text-muted-foreground mt-1">Monte uma cordada de {limits.min} a {limits.max} pessoas da sua clínica. Uma segura a outra no dia difícil.</p>
        </div>
      ) : <div className="flex flex-col gap-3">{cordadas.map((c) => <CordadaCard key={c.cordada_id} c={c} fresh={freshBy(c.cordada_id)} />)}</div>}

      <button type="button" onClick={() => setPickOpen(true)} data-testid="create-cordada" className="mt-5 w-full h-14 rounded-full bg-action text-on-action font-semibold flex items-center justify-center gap-2"><MsIcon name="add" size={22} /> Montar uma cordada</button>
      {profileOpen && <CommunityProfileSheet profile={profile} onClose={() => setProfileOpen(false)} />}
      {pickOpen && <PickExpeditionSheet catalog={catalog} limitsMax={limits.max} onClose={() => setPickOpen(false)} />}
    </div>
  );
}
