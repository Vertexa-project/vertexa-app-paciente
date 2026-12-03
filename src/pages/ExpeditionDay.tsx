import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MsIcon } from "@/components/icons";
import MountainProfile from "@/components/expeditions/MountainProfile";
import { useExpeditionToday, useExpeditionsHub, EXPEDITIONS_HUB_KEY } from "@/hooks/useExpeditions";
import { claimExpeditionDay, getMyAchievements } from "@/lib/api";
import { EXP_ACHIEVEMENTS_KEY } from "@/hooks/useExpeditionAchievements";
import { eventosDoClaim } from "@/lib/conquistas/servidor";
import { rodarConquistas } from "@/lib/conquistas/rodar";
import type { ClaimResult, ExpeditionTask, ExpeditionToday } from "@/lib/api";
import { fmtM, levelFor, progressFraction, tasksMissing } from "@/lib/expeditions";

const TASK_ICON: Record<ExpeditionTask["kind"], "fitness_center" | "restaurant" | "pill"> = { workout: "fitness_center", meal: "restaurant", supplement: "pill" };

function Celebration({ r, title, dayIndex, onBack, onSeals }: { r: ClaimResult; title: string; dayIndex: number; onBack: () => void; onSeals?: () => void }) {
  const to = levelFor(r.altitude_to);
  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_50%_25%,#3a1d10_0%,#0B0B0C_60%)] flex flex-col px-5 pt-24 pb-8" data-testid="celebration">
      <div className="max-w-[430px] w-full mx-auto flex-1 flex flex-col items-center text-center">
        <p className="text-xs tracking-[0.2em] font-semibold uppercase text-[#FFB547]">Dia {dayIndex} cumprido</p>
        <p className="text-7xl font-display font-light text-[#FFB547] mt-4" data-testid="celebration-gain">+{r.gained} m</p>
        <div className="w-28 h-28 rounded-full border-4 border-[#FE4927] bg-[#161618] flex items-center justify-center mt-8"><MsIcon name="landscape" filled size={56} className="text-[#FE4927]" /></div>
        <p className="text-xl font-display font-bold text-foreground mt-6" data-testid="celebration-text">{fmtM(r.expedition_meters_to)} na {title}.</p>
        <p className="text-base text-foreground/80 mt-1">{to.nextName ? `${to.nextName} está a ${fmtM(to.remaining)}.` : "Você está no Cume."}</p>
        {r.gained === 0 && <p className="text-sm text-muted-foreground mt-3" data-testid="celebration-cap">Hoje você já somou os 100 m do dia em outra expedição.</p>}
        {r.level_up && <p className="mt-4 rounded-full bg-[#34C77B]/15 text-[#34C77B] text-sm font-semibold px-4 py-1.5" data-testid="celebration-levelup">Novo nível: {r.level_to.name}</p>}
        {(r.bonus_gained ?? 0) > 0 && <p className="mt-3 text-sm font-semibold text-[#FFB547]" data-testid="celebration-bonus">+{r.bonus_gained} m de bônus das medalhas · altitude {fmtM(r.altitude_to)}</p>}
        {r.expedition_completed && <p className="mt-3 text-sm font-semibold text-[#FFB547]">Você chegou ao cume desta expedição!</p>}
        {(r.achievements?.length ?? 0) > 0 && onSeals && <button type="button" onClick={onSeals} data-testid="celebration-seals" className="mt-4 text-sm font-semibold text-[#5B8CFF]">Ver meus selos e medalhas</button>}
        <div className="flex-1" />
        <button type="button" onClick={onBack} className="w-full h-14 rounded-full bg-[#FE4927] text-white font-semibold mt-10">Voltar às expedições</button>
      </div>
    </div>
  );
}

export default function ExpeditionDay() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useExpeditionToday(id);
  const hub = useExpeditionsHub();
  const cordada = hub.data?.active.find((a) => a.expedition_id === id && a.mode === "cordada" && a.cordada_id) ?? null;
  const [result, setResult] = useState<ClaimResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const claim = useMutation({
    mutationFn: () => claimExpeditionDay(id as string),
    onSuccess: (r) => {
      setError(null);
      if (r.claimed) {
        // A tela do dia já reflete a resposta do servidor enquanto as animações rodam por cima (nada de "Confirmando…" parado).
        qc.setQueryData<ExpeditionToday | null>(["expeditions", "today", id], (old) => old ? { ...old, claimed: true, completed: old.completed || r.expedition_completed, meters: r.expedition_meters_to, altitude: r.altitude_to } : old);
      }
      void qc.invalidateQueries({ queryKey: EXPEDITIONS_HUB_KEY }); void qc.invalidateQueries({ queryKey: ["expeditions", "today", id] });
      if (!r.claimed) { setError("O servidor ainda não conta o dia de hoje como cumprido."); return; }
      void (async () => {
      // As animações só rodam DEPOIS da resposta do servidor, na ordem dia → cume → selo → medalha (1 medalha por dia); depois vem a tela de resumo.
      const eventos = eventosDoClaim(r, data?.date ?? new Date().toISOString().slice(0, 10));
      if (eventos.length > 0) {
        let jaHoje = true; // sem saber (erro de rede), não anima medalha: respeita o limite de 1 por dia
        try { jaHoje = (await getMyAchievements())?.medal_animated_today ?? true; } catch { /* mantém o padrão seguro */ }
        try { await rodarConquistas(eventos, { medalhaJaAnimadaHoje: jaHoje, metrosTotais: r.altitude_to }); } catch { /* animação é bônus: o resumo abaixo sempre aparece */ }
        void qc.invalidateQueries({ queryKey: EXP_ACHIEVEMENTS_KEY });
      }
      setResult(r);
      })();
    },
    onError: () => setError("Não foi possível confirmar o dia agora. Tente de novo."),
  });

  if (result && data) return <Celebration r={result} title={data.title} dayIndex={data.day_index} onBack={() => navigate("/expeditions", { replace: true })} onSeals={() => navigate("/expeditions?aba=selos", { replace: true })} />;
  if (isLoading) return <div className="min-h-screen bg-[#0B0B0C]" data-testid="day-loading" />;
  if (isError || !data) {
    return (
      <div className="min-h-screen bg-[#0B0B0C] px-5 pt-20 text-center">
        <p className="text-sm text-red-400">Não foi possível carregar o dia desta expedição.</p>
        <button type="button" onClick={() => refetch()} className="mt-3 text-sm text-[#FE4927] font-semibold">Tentar de novo</button>
        <button type="button" onClick={() => navigate("/expeditions")} className="block mx-auto mt-3 text-sm text-muted-foreground">Voltar</button>
      </div>
    );
  }
  const missing = tasksMissing(data.planned, data.done_count);
  const label = data.completed ? "Cume conquistado · expedição concluída"
    : data.claimed ? "Dia cumprido · volte amanhã"
    : data.fulfilled ? `Confirmar o dia · +${data.day_meters} m`
    : data.fallback_rule ? "Registre uma atividade do seu plano hoje"
    : `Falta${missing === 1 ? "" : "m"} ${missing} ${missing === 1 ? "tarefa" : "tarefas"} para cumprir o dia`;
  const frac = progressFraction(data.meters, data.goal_meters);
  const remaining = Math.max(0, data.goal_meters - data.meters);

  return (
    <div className="min-h-screen bg-[#0B0B0C] pb-32 overflow-x-hidden">
      <div className="max-w-[430px] mx-auto px-5 pt-12">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => navigate(-1)} aria-label="Voltar" className="w-10 h-10 rounded-full bg-[#161618] border border-white/5 flex items-center justify-center"><MsIcon name="arrow_back" size={22} className="text-foreground" /></button>
          <div className="min-w-0"><h1 className="text-lg font-display font-bold text-foreground truncate">{data.title}</h1><p className="text-xs text-muted-foreground">Dia {data.day_index} de {data.total_days}</p></div>
        </div>
        <div className="mt-6"><MountainProfile fraction={frac} /></div>
        <p className="text-5xl font-display font-light text-[#FFB547] mt-3" data-testid="day-meters">{fmtM(data.meters)}</p>
        <p className="text-xs text-muted-foreground mt-1" data-testid="day-sub">de {fmtM(data.goal_meters)} · faltam {fmtM(remaining)} · altitude {fmtM(data.altitude)} ({data.level.name})</p>

        <div className="rounded-3xl bg-[#161618] border border-white/5 p-4 mt-5" data-testid="day-tasks">
          <p className="text-[11px] tracking-[0.14em] text-muted-foreground font-semibold uppercase mb-2">Hoje · +{data.day_meters} m</p>
          {data.tasks.length === 0 ? (
            <p className="text-sm text-muted-foreground py-3">Seu plano não tem tarefas previstas para hoje. Qualquer registro de cuidado no app (refeição, treino, suplemento…) cumpre o dia.</p>
          ) : data.tasks.map((t) => (
            <div key={`${t.kind}-${t.id}`} className="flex items-center gap-3 py-3 border-b border-white/5 last:border-0" data-testid="day-task" data-done={t.done}>
              <MsIcon name={TASK_ICON[t.kind]} size={24} className="text-[#FE4927] shrink-0" />
              <div className="min-w-0 flex-1"><p className={`text-sm font-semibold truncate ${t.done ? "line-through text-muted-foreground" : "text-foreground"}`}>{t.title}</p>{t.detail && <p className="text-xs text-muted-foreground truncate">{t.detail}</p>}</div>
              {t.done ? <span className="w-7 h-7 rounded-full bg-[#34C77B] flex items-center justify-center shrink-0"><MsIcon name="check" size={18} className="text-white" /></span> : <span className="w-7 h-7 rounded-full border-2 border-white/20 shrink-0" />}
            </div>
          ))}
          {data.tasks.length > 0 && <p className="text-xs text-muted-foreground mt-2">Marque no seu plano; o dia vale com metade ou mais.</p>}
        </div>
        {cordada && (
          <button type="button" onClick={() => navigate(`/expeditions/cordada/${cordada.cordada_id}`)} data-testid="day-cordada"
            className="w-full mt-4 rounded-2xl bg-[#161618] border border-[#5B8CFF]/40 p-4 flex items-center gap-3 text-left">
            <MsIcon name="groups" size={26} className="text-[#5B8CFF] shrink-0" />
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-foreground">Sua cordada · {cordada.cordada_members ?? 1} {(cordada.cordada_members ?? 1) === 1 ? "pessoa" : "pessoas"}</span><span className="block text-xs text-muted-foreground">Veja quem já subiu hoje e segure a corda.</span></span>
            <MsIcon name="chevron_right" size={22} className="text-muted-foreground shrink-0" />
          </button>
        )}
        {error && <p role="alert" className="text-sm text-red-400 mt-3">{error}</p>}
      </div>
      <div className="fixed left-0 right-0 bottom-0 z-40 px-5 pb-6 pt-3 bg-gradient-to-t from-[#0B0B0C] via-[#0B0B0C]/95 to-transparent">
        <div className="max-w-[430px] mx-auto">
          <button type="button" data-testid="day-cta" disabled={!!data.completed || !data.fulfilled || data.claimed || claim.isPending} onClick={() => claim.mutate()}
            className={`w-full h-14 rounded-full font-semibold ${data.claimed || data.completed ? "bg-[#161618] border border-[#34C77B]/40 text-[#34C77B]" : "bg-[#FE4927] text-white disabled:bg-[#161618] disabled:text-muted-foreground disabled:border disabled:border-white/10"}`}>{claim.isPending ? "Confirmando…" : label}</button>
        </div>
      </div>
    </div>
  );
}
