import { useState } from "react";
import { MsIcon } from "@/components/icons";
import type { MsIconName } from "@/components/icons/msPaths";
import { useMyMuscleMap } from "@/hooks/useTrainingWeek";
import {
  BANDS, BAND_COLOR, BAND_LABEL, BAND_RANGE, BODY_BACK, BODY_FRONT, EMPTY_TEXT, MOBILITY_NOTE, MUSCLE_PERIODS, ONLY_SUPPORT_TEXT, PERIOD_LONG, PERIOD_SHORT,
  compareNote, isEmptyPeriod, mobilityRowText, muscleLabel, muscleViews, regionName, setsText, sourceText, unclassifiedText, withoutSetsText,
  type DeltaKind, type MuscleMap, type MusclePeriod, type MuscleView,
} from "@/lib/muscleVolume";

const DELTA_ICON: Record<DeltaKind, MsIconName> = { up: "trending_up", down: "trending_down", same: "compare" };

function MuscleRow({ v }: { v: MuscleView }) {
  return (
    <li className="grid grid-cols-[5.75rem_minmax(0,1fr)] items-center gap-x-2 gap-y-0.5 py-1.5" data-testid={`mm-row-${v.key}`} data-band={v.band}>
      <span className="text-xs font-semibold text-foreground [overflow-wrap:normal] [word-break:keep-all]">{v.label}</span>
      <div role="img" aria-label={`${v.label}: ${setsText(v.weighted)} contando o apoio, faixa ${BAND_LABEL[v.band]}`} className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full" style={{ width: `${v.bar}%`, backgroundColor: BAND_COLOR[v.band] }} />
      </div>
      <span />
      <p className="min-w-0 text-[11px] leading-tight text-muted-foreground">
        <span className="font-semibold text-foreground">{setsText(v.primary)}</span>
        {v.supportOnly ? ` · ${ONLY_SUPPORT_TEXT}` : ""}{` · ${BAND_LABEL[v.band]}`}
        {v.secondary > 0 && v.primary > 0 ? ` · apoio: ${v.secondary}` : v.secondary > 0 ? ` (${v.secondary} de apoio)` : ""}
        {v.delta ? <span className="ml-1" data-testid={`mm-delta-${v.key}`}><MsIcon name={DELTA_ICON[v.delta.kind]} size={12} className="mr-0.5 inline align-[-2px]" />{v.delta.text}</span> : null}
      </p>
    </li>
  );
}

function Side({ title, keys, views }: { title: string; keys: readonly string[]; views: MuscleView[] }) {
  return (
    <section aria-label={title} className="min-w-0">
      <h3 className="mb-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      <ul className="divide-y divide-border">{keys.map((k) => { const v = views.find((x) => x.key === k); return v ? <MuscleRow key={k} v={v} /> : null; })}</ul>
    </section>
  );
}

function Body({ map }: { map: MuscleMap }) {
  const cur = map.current;
  if (isEmptyPeriod(cur)) return <p className="mt-3 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground" data-testid="mm-empty">{EMPTY_TEXT}</p>;
  const views = muscleViews(map, muscleLabel);
  const without = withoutSetsText(cur);
  return (
    <>
      {cur.has_strength ? (
        <div className="mt-3 space-y-3">
          <p className="text-sm text-foreground" data-testid="mm-total"><span className="font-semibold">{setsText(cur.sets_total)}</span> no período. Na faixa, cada série conta 1 no músculo principal e 0,5 no de apoio.</p>
          <Side title="Frente do corpo" keys={BODY_FRONT} views={views} />
          <Side title="Costas" keys={BODY_BACK} views={views} />
          <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground" aria-label="Legenda das faixas" data-testid="mm-legend">
            {BANDS.map((b) => (
              <li key={b} className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: BAND_COLOR[b] }} aria-hidden /><span><strong className="font-semibold text-foreground">{BAND_LABEL[b]}</strong>: {BAND_RANGE[b]}</span></li>
            ))}
          </ul>
          <p className="text-[11px] text-muted-foreground" data-testid="mm-source">{sourceText(cur)}</p>
          {cur.unclassified_sets > 0 ? <p className="text-[11px] text-foreground" data-testid="mm-unclassified">{unclassifiedText(cur.unclassified_sets)} (exercício ainda sem classificação; fica fora do mapa).</p> : null}
          {without ? <p className="text-[11px] text-muted-foreground">{without}</p> : null}
          <p className="text-[11px] text-muted-foreground" data-testid="mm-compare">{compareNote(map)}{isEmptyPeriod(map.previous) ? " O período anterior não tem treino registrado." : ""}</p>
        </div>
      ) : (
        <p className="mt-3 rounded-xl border border-dashed border-border p-3 text-sm text-muted-foreground" data-testid="mm-no-strength">Sem treino de força registrado no período.</p>
      )}
      <section className="mt-3 rounded-xl border border-border p-3" aria-label="Mobilidade" data-testid="mm-mobility">
        <div className="flex items-center gap-2"><MsIcon name="self_improvement" size={20} className="shrink-0 text-primary" /><h3 className="text-sm font-semibold text-foreground">Mobilidade por região</h3></div>
        {cur.mobility.has_data ? (
          <>
            <p className="mt-1 text-xs text-foreground">{mobilityRowText({ region: "", sessions: cur.mobility.sessions, minutes: cur.mobility.minutes })} no período</p>
            <ul className="mt-1 divide-y divide-border text-xs">
              {cur.mobility.regions.map((r) => (
                <li key={r.region} className="flex items-baseline justify-between gap-2 py-1.5"><span className="font-medium text-foreground">{regionName(r.region)}</span><span className="text-right text-muted-foreground">{mobilityRowText(r)}</span></li>
              ))}
            </ul>
          </>
        ) : <p className="mt-1 text-xs text-muted-foreground">Sem mobilidade registrada no período.</p>}
        <p className="mt-1.5 text-[11px] text-muted-foreground">{MOBILITY_NOTE}</p>
      </section>
    </>
  );
}

/**
 * "Músculos trabalhados" em Meu Treino (cartão 2055, Entrega 3): séries por músculo (principal conta 1; apoio à parte), faixa de intensidade, legenda, troca de período,
 * comparativo com o período anterior e mobilidade por região. Sem treino = "Sem treino registrado no período" (nunca mapa zerado). Contas vêm do servidor.
 * O mapa de recuperação do corpo (DynamicBodyMap) continua à parte: este card não diz nada sobre recuperação.
 */
export default function MuscleVolumeCard() {
  const [period, setPeriod] = useState<MusclePeriod>("week");
  const { data: map, isLoading, isError, refetch } = useMyMuscleMap(period);
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-card" data-testid="muscle-volume-card">
      <div className="flex items-center gap-2"><MsIcon name="fitness_center" size={20} className="shrink-0 text-primary" /><p className="text-sm font-semibold text-foreground">Músculos trabalhados</p></div>
      <div role="group" aria-label="Período dos músculos trabalhados" className="mt-2 grid grid-cols-3 gap-1">
        {MUSCLE_PERIODS.map((p) => (
          <button key={p} type="button" aria-pressed={p === period} title={PERIOD_LONG[p]} onClick={() => setPeriod(p)}
            className={`flex h-11 min-w-0 items-center justify-center whitespace-nowrap rounded-xl border px-1 text-xs font-semibold ${p === period ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground"}`}>{PERIOD_SHORT[p]}</button>
        ))}
      </div>
      {isLoading ? <p className="mt-3 text-[11px] text-muted-foreground" aria-busy="true">Carregando seus músculos trabalhados…</p> : null}
      {isError && !isLoading ? (
        <div className="mt-3 flex items-center justify-between gap-2"><p className="text-[11px] text-muted-foreground">Não foi possível carregar agora.</p><button onClick={() => refetch()} className="text-[11px] font-semibold text-primary">Tentar novamente</button></div>
      ) : null}
      {map && !isLoading ? <Body map={map} /> : null}
      <p className="mt-3 flex items-start gap-1.5 text-[11px] text-muted-foreground" data-testid="mm-notice"><MsIcon name="info" size={14} className="mt-px shrink-0" /><span>{map?.notice ?? "Volume de séries registradas, não ativação do músculo, ganho de massa ou lesão. Não use o mapa sozinho para concluir sobre recuperação."}</span></p>
    </div>
  );
}
