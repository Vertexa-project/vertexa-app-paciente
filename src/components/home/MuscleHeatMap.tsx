import { useMemo } from "react";
import { BODY_VIEWBOX, OFFICIAL_MUSCLES, type BodySide } from "@/components/officialMuscles";
import { BAND_LABEL, BAND_BAR, muscleLabel, muscleViews, type Band, type MuscleMap } from "@/lib/muscleVolume";
import type { CanonicalMuscle } from "@/lib/api/types";
import bodyFront from "@/assets/body/Body_front.png";
import bodyBack from "@/assets/body/Body_back.png";

const OPACITY: Record<Band, number> = { 0: 0, 1: 0.4, 2: 0.7, 3: 0.95 };
const LEGEND: Band[] = [1, 2, 3];

function Face({ side, bands }: { side: BodySide; bands: Map<string, Band> }) {
  const { w, h } = BODY_VIEWBOX[side];
  return (
    <div className="relative aspect-[816/1456] h-[170px] min-w-0" data-testid={`mhm-${side}`}>
      <img src={side === "front" ? bodyFront : bodyBack} alt="" aria-hidden className="absolute inset-0 h-full w-full select-none object-contain" draggable={false} loading="lazy" />
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full" aria-hidden>
        {OFFICIAL_MUSCLES.filter((m) => m.side === side).map((m) => {
          const band = bands.get(m.muscle as CanonicalMuscle) ?? 0;
          return band > 0 ? <path key={m.id} d={m.d} data-muscle={m.muscle} data-band={band} fill="hsl(var(--primary))" fillOpacity={OPACITY[band]} /> : null;
        })}
      </svg>
    </div>
  );
}

/** Corpo de frente e de costas com cada grupo colorido pela faixa de séries da semana (a mesma régua da aba Evolução). */
export default function MuscleHeatMap({ map }: { map: MuscleMap }) {
  const views = useMemo(() => muscleViews(map, muscleLabel), [map]);
  const bands = useMemo(() => new Map(views.map((v) => [v.key, v.band] as const)), [views]);
  const worked = views.filter((v) => v.band > 0);
  const summary = worked.length ? worked.map((v) => `${v.label}: ${BAND_LABEL[v.band]}`).join("; ") : "nenhum grupo treinado";
  return (
    <div>
      <div role="img" aria-label={`Mapa muscular da semana. ${summary}`} className="flex items-center justify-center gap-6">
        <Face side="front" bands={bands} />
        <Face side="back" bands={bands} />
      </div>
      <ul className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground" aria-label="Legenda das cores" data-testid="mhm-legend">
        {LEGEND.map((b) => (
          <li key={b} className="inline-flex items-center gap-1"><span className={`h-2.5 w-2.5 rounded-full ${BAND_BAR[b]}`} aria-hidden />{BAND_LABEL[b]}</li>
        ))}
      </ul>
    </div>
  );
}
