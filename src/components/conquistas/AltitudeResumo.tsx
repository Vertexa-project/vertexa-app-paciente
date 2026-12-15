import { useNavigate } from "react-router-dom";
import { MsIcon, MsChevronRight } from "@/components/icons";
import { useExpeditionsHub } from "@/hooks/useExpeditions";
import { fmtM, levelFor, nextLevelText } from "@/lib/expeditions";

/**
 * Altitude no Perfil (Quadro #3122): os metros somados nos dias cumpridos e nas medalhas, o
 * acampamento atual e quanto falta para o próximo. Some em clínica sem Expedições.
 */
export default function AltitudeResumo() {
  const navigate = useNavigate();
  const { data } = useExpeditionsHub();
  if (!data || !data.enabled) return null;
  const l = levelFor(data.altitude);
  const pct = Math.round(l.progress * 100);
  return (
    <button type="button" onClick={() => navigate("/expeditions")} data-testid="perfil-altitude"
      className="w-full text-left bg-card rounded-2xl shadow-card mb-3 px-4 py-3.5 flex items-center gap-3 overflow-hidden">
      <MsIcon name="landscape" filled size={20} className="text-primary shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-sm text-foreground">Altitude</span>
          <span className="text-base font-display font-bold text-[#FFB547]" data-testid="perfil-altitude-valor">{fmtM(data.altitude)}</span>
        </span>
        <span className="block text-xs text-muted-foreground truncate" data-testid="perfil-altitude-nivel">{l.name}</span>
        <span className="block h-1.5 rounded-full bg-white/10 mt-1.5 overflow-hidden" role="progressbar" aria-label="Até o próximo acampamento" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <span className="block h-full rounded-full bg-[#FFB547]" style={{ width: `${pct}%` }} />
        </span>
        <span className="block text-xs text-muted-foreground mt-1">{nextLevelText(data.altitude)} · 100 m a cada dia cumprido</span>
      </span>
      <MsChevronRight size={16} className="text-muted-foreground shrink-0" />
    </button>
  );
}
