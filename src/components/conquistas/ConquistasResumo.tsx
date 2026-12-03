import { useNavigate } from "react-router-dom";
import { MsIcon, MsChevronRight } from "@/components/icons";
import { useExpeditionAchievements } from "@/hooks/useExpeditionAchievements";
import { SELO_POR_ID } from "@/lib/conquistas/catalog";
import { CONQUISTAS_BASE } from "@/lib/conquistas/loader";
import { resumir } from "@/lib/conquistas/servidor";

/** Bloco compacto do Perfil: selos e medalhas conquistados, com link para o Passaporte. Some em clínica sem Expedições. Não carrega o módulo de animação. */
export default function ConquistasResumo() {
  const navigate = useNavigate();
  const { data } = useExpeditionAchievements();
  if (!data || !data.enabled) return null;
  const r = resumir(data.items);
  return (
    <button type="button" onClick={() => navigate("/expeditions?aba=selos")} data-testid="perfil-conquistas"
      className="w-full text-left bg-card rounded-2xl shadow-card mb-6 px-4 py-3.5 flex items-center gap-3 overflow-hidden">
      <MsIcon name="award_star" size={20} className="text-primary shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-foreground">Selos e medalhas</span>
        <span className="block text-xs text-muted-foreground" data-testid="perfil-conquistas-contagem">
          {`${r.selosGanhos} de ${r.selosTotal} selos · ${r.medalhasGanhas} de ${r.medalhasTotal} medalhas`}
        </span>
        {r.selosGanhos === 0 && r.medalhasGanhas === 0 && (
          <span className="block text-xs text-muted-foreground" data-testid="perfil-conquistas-convite">
            Chegue ao cume da sua primeira expedição para ganhar o primeiro selo.
          </span>
        )}
      </span>
      {r.ultimosSelos.length > 0 && (
        <span className="flex -space-x-2 shrink-0" aria-hidden="true">
          {r.ultimosSelos.map((id) => (
            <img key={id} src={`${CONQUISTAS_BASE}${SELO_POR_ID.get(id)?.arte ?? ""}`} alt="" width={28} height={28} loading="lazy" className="h-7 w-7 rounded-full border border-card object-cover" />
          ))}
        </span>
      )}
      <MsChevronRight size={16} className="text-muted-foreground shrink-0" />
    </button>
  );
}
