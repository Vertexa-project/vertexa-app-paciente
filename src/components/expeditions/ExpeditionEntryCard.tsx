import { useNavigate } from "react-router-dom";
import { MsIcon } from "@/components/icons";
import { useExpeditionsHub } from "@/hooks/useExpeditions";
import { fmtM, levelFor } from "@/lib/expeditions";

/** Cartão de entrada nas Expedições (Hoje e Jornada). Só aparece quando a clínica ligou Expedições; enquanto carrega ou em erro não ocupa espaço. */
export default function ExpeditionEntryCard() {
  const navigate = useNavigate();
  const { data } = useExpeditionsHub();
  if (!data || !data.enabled) return null;
  const ativas = data.active.length;
  const pendente = data.active.find((a) => !a.today_claimed);
  return (
    <button type="button" onClick={() => navigate("/expeditions")} data-testid="expedition-entry"
      className="w-full text-left rounded-2xl bg-surface border border-foreground/5 p-4 mb-4 flex items-center gap-3 active:scale-[0.99] transition-transform">
      <div className="w-12 h-12 shrink-0 rounded-2xl bg-brand/15 flex items-center justify-center"><MsIcon name="landscape" filled size={26} className="text-action-text" /></div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-display font-bold text-foreground">Expedições</p>
        <p className="text-xs text-muted-foreground line-clamp-2">
          {fmtM(data.altitude)} · {levelFor(data.altitude).name}
          {ativas > 0 ? ` · ${ativas} ${ativas === 1 ? "subida ativa" : "subidas ativas"}` : " · escolha sua primeira subida"}
        </p>
      </div>
      <span className={`text-xs font-semibold shrink-0 ${pendente ? "text-action-text" : "text-muted-foreground"}`}>{pendente ? "Subir hoje" : ativas > 0 ? "Em dia" : "Explorar"}</span>
    </button>
  );
}
