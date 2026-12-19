import { useNavigate } from "react-router-dom";
import { MsIcon } from "@/components/icons";
import type { ActiveExpedition, CompletedExpedition } from "@/lib/api";
import { fmtM, progressFraction } from "@/lib/expeditions";
import ExpeditionCover from "./ExpeditionCover";

function ActiveCard({ a, first }: { a: ActiveExpedition; first: boolean }) {
  const navigate = useNavigate();
  const progress = a.progress_meters ?? a.meters;
  const frac = progressFraction(progress, a.goal_meters);
  return (
    <button type="button" onClick={() => navigate(`/expeditions/${a.expedition_id}/day`)} data-testid="active-card"
      className="w-full text-left rounded-3xl bg-surface border border-foreground/5 overflow-hidden active:scale-[0.99] transition-transform">
      {first && <ExpeditionCover slug={a.slug} src={a.cover_url} eager className="w-full h-24" />}
      <div className="p-4">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-base font-display font-bold text-foreground truncate">{a.title}{a.mode === "solo" && <span className="ml-2 align-middle text-[10px] font-semibold tracking-wide rounded-full bg-foreground/10 px-2 py-0.5 text-muted-foreground">SOLO</span>}{a.mode === "cordada" && <span className="ml-2 align-middle text-[10px] font-semibold tracking-wide rounded-full bg-water/20 px-2 py-0.5 text-water" data-testid="cordada-chip">CORDADA{a.cordada_members ? ` · ${a.cordada_members}` : ""}</span>}</p>
            <p className="text-xs text-muted-foreground">Dia {a.day_index} de {a.total_days}</p>
          </div>
          {a.today_claimed
            ? <span className="w-8 h-8 rounded-full bg-done-fill flex items-center justify-center" aria-label="Dia cumprido"><MsIcon name="check" size={20} className="text-foreground" /></span>
            : <span className="text-xs font-semibold text-action-text shrink-0">Ver o dia</span>}
        </div>
        <div className="h-1.5 rounded-full bg-foreground/10 mt-3 overflow-hidden"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.round(frac * 100)}%` }} /></div>
        <p className="text-xs text-muted-foreground mt-1.5">{fmtM(progress)} de {fmtM(a.goal_meters)}</p>
      </div>
    </button>
  );
}

function fmtData(iso: string) { const d = new Date(iso); return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }); }

function CompletedCard({ c }: { c: CompletedExpedition }) {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(`/expeditions/${c.expedition_id}`)} data-testid="completed-card"
      className="w-full text-left rounded-2xl bg-surface border border-foreground/5 p-3 flex items-center gap-3 active:scale-[0.99] transition-transform">
      <ExpeditionCover slug={c.slug} src={c.cover_url} className="w-12 h-12 rounded-xl shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground truncate">{c.title}</span>
        <span className="block text-xs text-muted-foreground">Cume em {fmtData(c.finished_at)} · {fmtM(c.meters)}</span>
      </span>
      <span className="w-8 h-8 rounded-full bg-done-fill flex items-center justify-center shrink-0" aria-label="Concluída"><MsIcon name="check" size={18} className="text-foreground" /></span>
    </button>
  );
}

export default function SubindoTab({ active, completed = [], onExplore }: { active: ActiveExpedition[]; completed?: CompletedExpedition[]; onExplore: () => void }) {
  const navigate = useNavigate();
  const pendente = active.find((a) => !a.today_claimed);
  return (
    <div>
      <p className="text-[11px] tracking-[0.14em] text-muted-foreground font-semibold uppercase mt-6 mb-3" data-testid="active-heading">
        {active.length === 0 ? "Suas subidas" : `Suas subidas · ${active.length} ${active.length === 1 ? "ativa" : "ativas"}`}
      </p>
      {active.length === 0 ? (
        <div className="rounded-3xl bg-surface border border-foreground/5 p-6 text-center" data-testid="active-empty">
          <MsIcon name="hiking" size={36} className="text-action-text mx-auto mb-2" />
          <p className="text-sm font-semibold text-foreground">Você ainda não está subindo nenhuma expedição</p>
          <p className="text-xs text-muted-foreground mt-1">Escolha uma e ganhe 100 m a cada dia cumprido do seu plano.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">{active.map((a, i) => <ActiveCard key={a.participant_id} a={a} first={i === 0} />)}</div>
      )}
      {completed.length > 0 && (
        <div className="mt-6" data-testid="completed-list">
          <p className="text-[11px] tracking-[0.14em] text-muted-foreground font-semibold uppercase mb-3">Concluídas · {completed.length}</p>
          <div className="flex flex-col gap-2 pb-24">{completed.map((c) => <CompletedCard key={c.participant_id} c={c} />)}</div>
        </div>
      )}
      <div className="fixed left-0 right-0 bottom-16 z-40 px-5 pb-3 pt-2 bg-gradient-to-t from-background via-background/95 to-transparent">
        <div className="max-w-[430px] mx-auto">
          {active.length === 0 ? (
            <button type="button" onClick={onExplore} className="w-full h-14 rounded-full bg-action text-on-action font-semibold">Escolher uma expedição</button>
          ) : pendente ? (
            <button type="button" onClick={() => navigate(`/expeditions/${pendente.expedition_id}/day`)} className="w-full h-14 rounded-full bg-action text-on-action font-semibold flex items-center justify-center gap-2">
              <MsIcon name="hiking" size={22} /> Subir hoje · +100 m
            </button>
          ) : (
            <div className="w-full h-14 rounded-full bg-surface border border-done-fill/40 text-done font-semibold flex items-center justify-center gap-2" data-testid="all-done"><MsIcon name="check" size={22} /> Dia cumprido · volte amanhã</div>
          )}
        </div>
      </div>
    </div>
  );
}
