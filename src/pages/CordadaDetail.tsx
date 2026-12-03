import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MsIcon } from "@/components/icons";
import { holdRope, leaveCordada, sendCordadaIncentive } from "@/lib/api";
import type { CordadaMember } from "@/lib/api";
import { cordadaErrorMessage, dayLabel, streakText, upText } from "@/lib/cordadas";
import { cordadaKey, CORDADAS_KEY, useCordada } from "@/hooks/useCordadas";
import { EXPEDITIONS_HUB_KEY } from "@/hooks/useExpeditions";
import CommunityAvatar from "@/components/cordadas/CommunityAvatar";
import InviteSheet from "@/components/cordadas/InviteSheet";
import Sheet from "@/components/cordadas/Sheet";
import MuralFeed from "@/components/mural/MuralFeed";

const CHIP: Record<string, string> = { subiu: "bg-[#34C77B]/15 text-[#34C77B]", protegido: "bg-[#5B8CFF]/15 text-[#5B8CFF]", nao_subiu: "bg-white/10 text-muted-foreground" };

function MemberRow({ m, busy, onHold, onCheer }: { m: CordadaMember; busy: boolean; onHold: (day: "today" | "yesterday") => void; onCheer: () => void }) {
  return (
    <div className="rounded-2xl bg-[#161618] border border-white/5 p-3" data-testid="member-row" data-today={m.today ?? ""}>
      <div className="flex items-center gap-3">
        <CommunityAvatar avatarKey={m.avatar_key} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground truncate">{m.nickname}{m.is_me && <span className="ml-1.5 text-[10px] font-bold uppercase text-muted-foreground">você</span>}</p>
          {m.role === "leader" && <p className="text-[11px] text-[#FFB547] font-semibold">Líder da cordada</p>}
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${CHIP[m.today ?? "nao_subiu"]}`} data-testid="member-status">{dayLabel(m.today)}</span>
      </div>
      {(m.can_hold_today || m.can_hold_yesterday || (m.can_cheer && !m.cheered_today)) && (
        <div className="flex flex-wrap gap-2 mt-3">
          {m.can_hold_today && <button type="button" disabled={busy} onClick={() => onHold("today")} data-testid="hold-today" className="h-9 px-4 rounded-full bg-[#5B8CFF] text-white text-xs font-semibold disabled:opacity-60">Segurar a corda</button>}
          {m.can_hold_yesterday && <button type="button" disabled={busy} onClick={() => onHold("yesterday")} data-testid="hold-yesterday" className="h-9 px-4 rounded-full border border-[#5B8CFF]/60 text-[#5B8CFF] text-xs font-semibold disabled:opacity-60">Segurar o dia de ontem</button>}
          {m.can_cheer && !m.cheered_today && <button type="button" disabled={busy} onClick={onCheer} data-testid="cheer" className="h-9 px-4 rounded-full border border-white/15 text-foreground text-xs font-semibold disabled:opacity-60">Dar força</button>}
        </div>
      )}
      {m.cheered_today && !m.is_me && <p className="text-[11px] text-muted-foreground mt-2">Você já deu força hoje.</p>}
    </div>
  );
}

function yesterdayKey(today: string): string { const d = new Date(`${today}T12:00:00`); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }

export default function CordadaDetail() {
  const { cordadaId } = useParams<{ cordadaId: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useCordada(cordadaId);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const refresh = async () => { await Promise.all([qc.invalidateQueries({ queryKey: cordadaKey(cordadaId) }), qc.invalidateQueries({ queryKey: CORDADAS_KEY }), qc.invalidateQueries({ queryKey: EXPEDITIONS_HUB_KEY })]); };
  const onErr = (e: unknown) => { setError(cordadaErrorMessage(e)); setNote(null); void refresh(); };
  const hold = useMutation({
    mutationFn: (v: { member: string; day: "today" | "yesterday" }) => holdRope(cordadaId as string, v.member, v.day === "yesterday" && data ? yesterdayKey(data.today) : undefined),
    onSuccess: async () => { setNote("Você segurou a corda. O dia dele conta como protegido e a sequência da cordada continua."); setError(null); await refresh(); }, onError: onErr,
  });
  const cheer = useMutation({
    mutationFn: (member: string) => sendCordadaIncentive(cordadaId as string, member),
    onSuccess: async () => { setNote("Força enviada!"); setError(null); await refresh(); }, onError: onErr,
  });
  const leave = useMutation({
    mutationFn: () => leaveCordada(cordadaId as string),
    onSuccess: async () => { await refresh(); navigate("/expeditions?aba=cordadas", { replace: true }); }, onError: (e) => { setLeaveOpen(false); onErr(e); },
  });

  if (isLoading) return <div className="min-h-screen bg-[#0B0B0C]" data-testid="cordada-loading" />;
  if (isError || !data) {
    return (
      <div className="min-h-screen bg-[#0B0B0C] px-5 pt-20 text-center">
        <p className="text-sm text-red-400" data-testid="cordada-missing">Não foi possível abrir essa cordada.</p>
        <button type="button" onClick={() => refetch()} className="mt-3 text-sm text-[#FE4927] font-semibold">Tentar de novo</button>
        <button type="button" onClick={() => navigate("/expeditions?aba=cordadas")} className="block mx-auto mt-3 text-sm text-muted-foreground">Voltar às cordadas</button>
      </div>
    );
  }
  const open = data.status === "ativa";
  const busy = hold.isPending || cheer.isPending;
  const spots = data.limits.max - data.members_count;
  return (
    <div className="min-h-screen bg-[#0B0B0C] pb-32 overflow-x-hidden">
      <div className="max-w-[430px] mx-auto px-5 pt-12">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => navigate("/expeditions?aba=cordadas")} aria-label="Voltar" className="w-10 h-10 rounded-full bg-[#161618] border border-white/5 flex items-center justify-center shrink-0"><MsIcon name="arrow_back" size={22} className="text-foreground" /></button>
          <div className="min-w-0"><h1 className="text-lg font-display font-bold text-foreground truncate">Cordada · {data.expedition.title}</h1><p className="text-xs text-muted-foreground">{data.members_count} de até {data.limits.max} pessoas</p></div>
        </div>

        <div className="rounded-3xl bg-[#161618] border border-white/5 p-5 mt-6 text-center" data-testid="cordada-summary">
          <p className="text-5xl font-display font-light text-[#FFB547]" data-testid="up-today">{data.up_today}<span className="text-2xl text-muted-foreground"> de {data.members_count}</span></p>
          <p className="text-sm text-foreground mt-1">{open ? `${upText(data.up_today, data.members_count)} hoje` : data.status === "concluida" ? "A cordada chegou inteira ao cume!" : "Cordada encerrada"}</p>
          <p className="text-xs text-muted-foreground mt-1" data-testid="streak">{streakText(data.streak)}</p>
        </div>

        <p className="text-[11px] tracking-[0.14em] text-muted-foreground font-semibold uppercase mt-6 mb-3">Quem sobe com você</p>
        <div className="flex flex-col gap-2.5" data-testid="members">
          {data.members.map((m) => (
            <MemberRow key={m.member_id} m={m} busy={busy} onHold={(day) => { setError(null); hold.mutate({ member: m.member_id, day }); }} onCheer={() => { setError(null); cheer.mutate(m.member_id); }} />
          ))}
        </div>

        {open && (
          <div className="rounded-2xl bg-[#161618] border border-white/5 p-4 mt-4" data-testid="protection-card">
            <p className="text-sm font-semibold text-foreground flex items-center gap-2"><MsIcon name="shield" size={20} className="text-[#5B8CFF]" /> Proteção da semana: {data.protection.used_this_week >= data.limits.weekly_protections ? "já usada" : "disponível"}</p>
            <p className="text-xs text-muted-foreground mt-1">A cordada tem {data.limits.weekly_protections} proteção por semana. Quem já cumpriu o dia pode segurar a corda de quem não conseguiu: o dia dele conta como protegido (sem metros) e a sequência da cordada não quebra.</p>
          </div>
        )}
        {note && <p role="status" className="text-sm text-[#34C77B] mt-3" data-testid="cordada-note">{note}</p>}
        {error && <p role="alert" className="text-sm text-red-400 mt-3">{error}</p>}

        <p className="text-[11px] tracking-[0.14em] text-muted-foreground font-semibold uppercase mt-8 mb-3">Mural da cordada</p>
        <MuralFeed scope="cordada" cordadaId={data.cordada_id} canPost={open} placeholder="Mande um recado para a cordada…" emptyText="Ainda não há mensagens. Chame o pessoal para subir!" closedText="Cordada encerrada: o mural fica só para leitura." />

        {open && data.is_leader && data.pending_invites.length > 0 && (
          <div className="mt-6" data-testid="pending-invites">
            <p className="text-[11px] tracking-[0.14em] text-muted-foreground font-semibold uppercase mb-2">Convites esperando resposta</p>
            {data.pending_invites.map((p) => <div key={p.invite_id} className="flex items-center gap-3 py-1.5"><CommunityAvatar avatarKey={p.avatar_key} size={32} /><span className="text-sm text-foreground truncate">{p.nickname}</span></div>)}
          </div>
        )}

        <div className="flex flex-col gap-2.5 mt-6">
          <button type="button" onClick={() => navigate(`/expeditions/${data.expedition.id}/day`)} data-testid="go-day" className="h-12 rounded-full border border-white/15 text-sm font-semibold text-foreground">Ver o meu dia de hoje</button>
          {open && <button type="button" onClick={() => setLeaveOpen(true)} data-testid="leave-cordada" className="h-12 rounded-full text-sm font-semibold text-red-400">Sair da cordada</button>}
        </div>
      </div>

      {open && data.is_leader && (
        <div className="fixed left-0 right-0 bottom-0 z-40 px-5 pb-6 pt-3 bg-gradient-to-t from-[#0B0B0C] via-[#0B0B0C]/95 to-transparent">
          <div className="max-w-[430px] mx-auto">
            {spots > 0 && data.invite_code
              ? <button type="button" onClick={() => setInviteOpen(true)} data-testid="open-invite" className="w-full h-14 rounded-full bg-[#FE4927] text-white font-semibold flex items-center justify-center gap-2"><MsIcon name="share" size={22} /> Convidar · {spots} {spots === 1 ? "vaga" : "vagas"}</button>
              : <div className="w-full h-14 rounded-full bg-[#161618] border border-white/10 text-muted-foreground font-semibold flex items-center justify-center" data-testid="cordada-full">Cordada completa</div>}
          </div>
        </div>
      )}
      {inviteOpen && data.invite_code && <InviteSheet cordadaId={data.cordada_id} code={data.invite_code} expeditionTitle={data.expedition.title} onClose={() => setInviteOpen(false)} />}
      {leaveOpen && (
        <Sheet title="Sair da cordada?" onClose={() => setLeaveOpen(false)} testId="leave-sheet">
          <p className="text-sm text-muted-foreground -mt-2">Você deixa de subir essa expedição com o grupo. O que você já cumpriu continua na sua altitude.{data.is_leader ? " A liderança passa para quem entrou primeiro." : ""}</p>
          <div className="grid grid-cols-2 gap-2 mt-5">
            <button type="button" onClick={() => setLeaveOpen(false)} className="h-12 rounded-full border border-white/15 text-sm font-semibold text-foreground">Ficar</button>
            <button type="button" disabled={leave.isPending} onClick={() => leave.mutate()} data-testid="leave-confirm" className="h-12 rounded-full bg-red-500 text-white text-sm font-semibold disabled:opacity-60">{leave.isPending ? "Saindo…" : "Sair"}</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
