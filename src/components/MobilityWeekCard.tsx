import { useNavigate } from "react-router-dom";
import { MsIcon } from "@/components/icons";
import { useMyMobilityWeek } from "@/hooks/useMobility";
import { sessionsDoneText, weekProgressText } from "@/lib/mobility";

/** Mobilidade da semana no Treino: feito/meta (ou "Sem meta", nunca 0%) e o atalho para registrar. */
export default function MobilityWeekCard({ context }: { context?: "aquecimento" | "final" }) {
  const navigate = useNavigate();
  const { data: week, isLoading } = useMyMobilityWeek();
  return (
    <div className="bg-card rounded-2xl p-4 border border-border shadow-card" data-testid="mobility-week-card">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
          <MsIcon name="self_improvement" size={24} className="text-primary" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">Mobilidade da semana</p>
          {isLoading ? (
            <p className="text-[11px] text-muted-foreground" aria-busy="true">Carregando…</p>
          ) : week ? (
            <>
              <p className="text-base font-display font-bold text-foreground" data-testid="mobility-progress">{weekProgressText(week)}</p>
              <p className="text-[11px] text-muted-foreground">{sessionsDoneText(week.done)}{week.minutes > 0 ? ` · ${week.minutes} min` : ""}</p>
            </>
          ) : (
            <p className="text-[11px] text-muted-foreground">Não foi possível carregar agora.</p>
          )}
        </div>
      </div>
      <button
        onClick={() => navigate(context ? `/mobility?context=${context}` : "/mobility")}
        className="mt-3 w-full py-3 rounded-xl gradient-orange text-primary-foreground text-sm font-display font-bold"
      >
        Registrar mobilidade
      </button>
    </div>
  );
}
