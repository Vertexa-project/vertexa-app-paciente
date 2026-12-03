import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MsIcon } from "@/components/icons";
import ExpeditionCover from "@/components/expeditions/ExpeditionCover";
import { useExpeditionsHub, EXPEDITIONS_HUB_KEY } from "@/hooks/useExpeditions";
import { joinExpedition } from "@/lib/api";
import { canJoinSolo, fmtM, joinErrorMessage, modeLabel, statusBadge } from "@/lib/expeditions";
import { localDateKey } from "@/lib/pendingLogic";

function ModeSheet({ onClose, onStart, busy, error }: { onClose: () => void; onStart: () => void; busy: boolean; error: string | null }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-end bg-black/60" onClick={onClose} data-testid="mode-sheet-backdrop">
      <div role="dialog" aria-modal="true" aria-label="Como você quer subir?" onClick={(e) => e.stopPropagation()} className="w-full max-w-[430px] mx-auto rounded-t-3xl bg-[#161618] border-t border-white/10 p-5 pb-8">
        <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-4" />
        <h2 className="text-2xl font-display font-bold text-foreground mb-4">Como você quer subir?</h2>
        <div className="rounded-2xl border border-[#FE4927] bg-[#FE4927]/10 p-4 flex items-start gap-3">
          <div className="w-12 h-12 rounded-xl bg-[#FE4927] flex items-center justify-center shrink-0"><MsIcon name="hiking" size={26} className="text-white" /></div>
          <div className="flex-1"><p className="font-semibold text-foreground">Subir sozinho</p><p className="text-sm text-muted-foreground">No seu ritmo. Só você e a sua equipe veem o seu dia.</p></div>
          <span className="w-7 h-7 rounded-full bg-[#FE4927] flex items-center justify-center shrink-0"><MsIcon name="check" size={18} className="text-white" /></span>
        </div>
        <div className="rounded-2xl border border-white/10 p-4 mt-3 flex items-start gap-3 opacity-60" aria-disabled="true" data-testid="mode-cordada">
          <div className="w-12 h-12 rounded-xl bg-[#5B8CFF] flex items-center justify-center shrink-0"><MsIcon name="groups" size={26} className="text-white" /></div>
          <div className="flex-1"><p className="font-semibold text-foreground">Subir em cordada <span className="ml-1 text-[10px] font-bold uppercase rounded-full bg-white/10 px-2 py-0.5">Em breve</span></p><p className="text-sm text-muted-foreground">De 2 a 4 pessoas da mesma clínica. Uma segura a outra.</p></div>
        </div>
        {error && <p role="alert" className="text-sm text-red-400 mt-3">{error}</p>}
        <button type="button" disabled={busy} onClick={onStart} className="w-full h-14 rounded-full bg-[#FE4927] text-white font-semibold mt-5 disabled:opacity-60">{busy ? "Entrando…" : "Começar sozinho"}</button>
      </div>
    </div>
  );
}

export default function ExpeditionDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading, isError } = useExpeditionsHub();
  const [sheet, setSheet] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const join = useMutation({
    mutationFn: () => joinExpedition(id as string, "solo"),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: EXPEDITIONS_HUB_KEY }); navigate(`/expeditions/${id}/day`, { replace: true }); },
    onError: (e) => setError(joinErrorMessage(e)),
  });
  const e = data?.catalog.find((x) => x.id === id);
  const today = localDateKey(new Date());

  if (isLoading) return <div className="min-h-screen bg-[#0B0B0C]" data-testid="detail-loading" />;
  if (isError || !data?.enabled || !e) {
    return (
      <div className="min-h-screen bg-[#0B0B0C] px-5 pt-20 text-center">
        <p className="text-sm text-muted-foreground" data-testid="detail-missing">{isError ? "Não foi possível carregar a expedição." : "Essa expedição não está disponível para você."}</p>
        <button type="button" onClick={() => navigate("/expeditions?aba=explorar")} className="mt-4 text-sm text-[#FE4927] font-semibold">Voltar às expedições</button>
      </div>
    );
  }
  const badge = statusBadge(e, today);
  let cta: { label: string; disabled: boolean; onClick?: () => void };
  if (e.joined) cta = { label: "Ver o dia de hoje", disabled: false, onClick: () => navigate(`/expeditions/${e.id}/day`) };
  else if (canJoinSolo(e)) cta = { label: e.completed_at ? "Subir de novo" : "Escolher como subir", disabled: false, onClick: () => { setError(null); setSheet(true); } };
  else if (e.status === "em_breve") cta = { label: badge ?? "Em breve", disabled: true };
  else if (e.mode === "cordada") cta = { label: "Disponível em cordada · em breve", disabled: true };
  else cta = { label: "Expedição encerrada", disabled: true };

  return (
    <div className="min-h-screen bg-[#0B0B0C] pb-32 overflow-x-hidden">
      <div className="relative">
        <ExpeditionCover slug={e.slug} src={e.cover_url} eager className="w-full h-72" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0C] via-[#0B0B0C]/30 to-transparent" />
        <button type="button" onClick={() => navigate(-1)} aria-label="Voltar" className="absolute top-12 left-5 w-10 h-10 rounded-full bg-black/50 flex items-center justify-center"><MsIcon name="arrow_back" size={22} className="text-white" /></button>
      </div>
      <div className="max-w-[430px] mx-auto px-5 -mt-16 relative">
        {(e.from_clinic || badge || e.season_label) && (
          <span className="inline-block rounded-md bg-[#FE4927]/20 text-[#FE4927] text-[11px] font-bold uppercase tracking-wide px-2.5 py-1 mb-2" data-testid="detail-badge">
            {e.from_clinic ? `Da sua clínica · ${e.season_label ?? ""}` : badge ?? e.season_label}
          </span>
        )}
        <h1 className="text-[32px] leading-tight font-display font-bold text-foreground">{e.title}</h1>
        <p className="text-sm text-muted-foreground mt-1">{e.description ?? modeLabel(e.mode)}</p>
        <div className="grid grid-cols-3 gap-2.5 mt-5" data-testid="detail-stats">
          <div className="rounded-2xl bg-[#161618] border border-white/5 p-3"><p className="text-xl font-display font-bold text-foreground">{e.duration_days}</p><p className="text-xs text-muted-foreground">dias</p></div>
          <div className="rounded-2xl bg-[#161618] border border-[#FFB547]/30 p-3"><p className="text-xl font-display font-bold text-[#FFB547]">{fmtM(e.goal_meters)}</p><p className="text-xs text-muted-foreground">até o cume</p></div>
          <div className="rounded-2xl bg-[#161618] border border-white/5 p-3"><p className="text-xl font-display font-bold text-foreground">{e.climbing}</p><p className="text-xs text-muted-foreground">subindo</p></div>
        </div>
        <div className="rounded-3xl bg-[#161618] border border-white/5 p-4 mt-4" data-testid="detail-rule">
          <p className="text-[11px] tracking-[0.14em] text-muted-foreground font-semibold uppercase mb-3">Cada dia cumprido · +100 m</p>
          {[{ icon: "fitness_center", t: "Os treinos do seu plano no dia" }, { icon: "restaurant", t: "As refeições do seu plano" }, { icon: "pill", t: "Os suplementos que a equipe indicou" }].map((r) => (
            <div key={r.t} className="flex items-center gap-3 py-1.5"><MsIcon name={r.icon as "pill"} size={22} className="text-[#FE4927]" /><span className="text-sm text-foreground">{r.t}</span></div>
          ))}
          <p className="text-xs text-muted-foreground mt-2">O dia vale quando você cumpre pelo menos metade do que está previsto. No máximo 100 m por dia: fazer a mais não soma mais.</p>
        </div>
      </div>
      <div className="fixed left-0 right-0 bottom-0 z-40 px-5 pb-6 pt-3 bg-gradient-to-t from-[#0B0B0C] via-[#0B0B0C]/95 to-transparent">
        <div className="max-w-[430px] mx-auto">
          <button type="button" disabled={cta.disabled} onClick={cta.onClick} data-testid="detail-cta"
            className="w-full h-14 rounded-full bg-[#FE4927] text-white font-semibold disabled:bg-[#161618] disabled:text-muted-foreground disabled:border disabled:border-white/10">{cta.label}</button>
        </div>
      </div>
      {sheet && <ModeSheet onClose={() => setSheet(false)} onStart={() => join.mutate()} busy={join.isPending} error={error} />}
    </div>
  );
}
