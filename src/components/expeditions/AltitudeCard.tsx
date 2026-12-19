import { MsIcon } from "@/components/icons";
import { fmtM, levelFor, nextLevelText } from "@/lib/expeditions";

/** Cartão da altitude acumulada do paciente: nível, metros e quanto falta para o próximo acampamento. */
export default function AltitudeCard({ altitude }: { altitude: number }) {
  const l = levelFor(altitude);
  return (
    <div className="rounded-3xl bg-surface border border-foreground/5 p-4 flex items-center gap-4" data-testid="altitude-card">
      <div className="w-16 h-16 shrink-0 rounded-full bg-brand/15 border-2 border-brand flex items-center justify-center">
        <MsIcon name="landscape" filled size={32} className="text-action-text" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground truncate">{l.name}</p>
        <p className="text-3xl font-display font-bold text-diet leading-tight" data-testid="altitude-value">{fmtM(altitude)}</p>
        <div className="h-1.5 rounded-full bg-foreground/10 mt-1.5 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(l.progress * 100)}>
          <div className="h-full rounded-full bg-diet-fill" style={{ width: `${Math.round(l.progress * 100)}%` }} />
        </div>
        <p className="text-xs text-muted-foreground mt-1.5" data-testid="altitude-next">{nextLevelText(altitude)}</p>
      </div>
    </div>
  );
}
