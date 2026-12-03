import { MsIcon } from "@/components/icons";
import { fmtM, levelFor, nextLevelText } from "@/lib/expeditions";

/** Cartão da altitude acumulada do paciente: nível, metros e quanto falta para o próximo acampamento. */
export default function AltitudeCard({ altitude }: { altitude: number }) {
  const l = levelFor(altitude);
  return (
    <div className="rounded-3xl bg-[#161618] border border-white/5 p-4 flex items-center gap-4" data-testid="altitude-card">
      <div className="w-16 h-16 shrink-0 rounded-full bg-[#FE4927]/15 border-2 border-[#FE4927] flex items-center justify-center">
        <MsIcon name="landscape" filled size={32} className="text-[#FE4927]" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground truncate">{l.name}</p>
        <p className="text-3xl font-display font-bold text-[#FFB547] leading-tight" data-testid="altitude-value">{fmtM(altitude)}</p>
        <div className="h-1.5 rounded-full bg-white/10 mt-1.5 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(l.progress * 100)}>
          <div className="h-full rounded-full bg-[#FFB547]" style={{ width: `${Math.round(l.progress * 100)}%` }} />
        </div>
        <p className="text-xs text-muted-foreground mt-1.5" data-testid="altitude-next">{nextLevelText(altitude)}</p>
      </div>
    </div>
  );
}
