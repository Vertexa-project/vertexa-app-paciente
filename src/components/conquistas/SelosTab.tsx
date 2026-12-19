import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { MsIcon } from "@/components/icons";
import Passaporte from "./Passaporte";
import Medalhas from "./Medalhas";
import { useExpeditionAchievements, EXP_ACHIEVEMENTS_KEY } from "@/hooks/useExpeditionAchievements";
import { mapasConquistados, eventosPendentes, progressoVisivel, resumir } from "@/lib/conquistas/servidor";
import { rodarConquistas } from "@/lib/conquistas/rodar";
import { AVISO_MEDALHA } from "@/lib/conquistas/queue";

type Vista = "passaporte" | "medalhas";

/** Aba Selos das Expedições: Passaporte e Medalhas ligados ao servidor. Ao abrir, anima o que ficou pendente (1 medalha por dia) e grava visto_em. */
export default function SelosTab({ vistaInicial = "passaporte" }: { vistaInicial?: Vista }) {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useExpeditionAchievements();
  const [vista, setVista] = useState<Vista>(vistaInicial);
  const [avisos, setAvisos] = useState(0);
  const jaRodou = useRef(false);

  useEffect(() => {
    if (!data || !data.enabled || jaRodou.current) return;
    jaRodou.current = true;
    const pend = eventosPendentes(data.items);
    if (pend.length === 0) return;
    void rodarConquistas(pend, { medalhaJaAnimadaHoje: data.medal_animated_today, metrosTotais: data.altitude?.total }).then((r) => {
      setAvisos(r.avisos.length);
      if (r.destino) setVista(r.destino);
      void qc.invalidateQueries({ queryKey: EXP_ACHIEVEMENTS_KEY });
    });
  }, [data, qc]);

  const mapas = useMemo(() => mapasConquistados(data?.items ?? []), [data]);
  const progresso = useMemo(() => progressoVisivel(data?.progress ?? {}), [data]);
  const resumo = useMemo(() => resumir(data?.items ?? []), [data]);

  if (isLoading) return <div className="mt-6 h-64 rounded-3xl bg-foreground/5 animate-pulse" data-testid="selos-loading" />;
  if (isError || !data) {
    return (
      <div className="mt-10 text-center" data-testid="selos-erro">
        <p className="text-sm text-danger">Não foi possível carregar seus selos e medalhas.</p>
        <button type="button" onClick={() => refetch()} className="mt-3 text-sm text-action-text font-semibold">Tentar de novo</button>
      </div>
    );
  }
  if (!data.enabled) {
    return <p className="mt-10 text-center text-sm text-muted-foreground" data-testid="selos-off">Selos e medalhas ainda não estão ativos na sua clínica.</p>;
  }

  return (
    <div className="mt-5 w-full max-w-full overflow-x-hidden" data-testid="selos-tab">
      <div role="tablist" aria-label="Selos e medalhas" className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-surface border border-foreground/5">
        {([["passaporte", `Passaporte · ${resumo.selosGanhos}/${resumo.selosTotal}`], ["medalhas", `Medalhas · ${resumo.medalhasGanhas}/${resumo.medalhasTotal}`]] as const).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={vista === k} onClick={() => setVista(k)} className={`h-9 rounded-xl text-[13px] font-medium truncate px-1 ${vista === k ? "bg-foreground/10 text-foreground" : "text-muted-foreground"}`}>{label}</button>
        ))}
      </div>
      {avisos > 0 && (
        <p className="mt-3 flex items-center gap-2 rounded-2xl bg-diet-fill/10 px-3 py-2 text-xs font-semibold text-diet" role="status" data-testid="selos-aviso">
          <MsIcon name="award_star" size={16} /> {avisos === 1 ? AVISO_MEDALHA : `${avisos} novas medalhas no perfil`} · a próxima aparece amanhã
        </p>
      )}
      <div className="mt-3">
        {vista === "passaporte" ? <Passaporte selos={mapas.selos} /> : <Medalhas medalhas={mapas.medalhas} progresso={progresso} />}
      </div>
      <p className="mt-3 text-center text-[11px] text-muted-foreground">Cada dia cumprido soma 100 m; as medalhas dão um bônus de altitude.</p>
    </div>
  );
}
