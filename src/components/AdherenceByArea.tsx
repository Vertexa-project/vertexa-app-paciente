import { useQuery } from "@tanstack/react-query";
import { getMyAdherence } from "@/lib/api/engine";
import { adherenceDetail, adherenceValue, AREA_LABEL } from "@/lib/engine";

/** Adesão ao plano por área (feito ÷ previsto) no período escolhido na tela. */
export default function AdherenceByArea({ days }: { days: number }) {
  const q = useQuery({ queryKey: ["myAdherence", days], queryFn: () => getMyAdherence(days) });
  return (
    <div className="bg-card rounded-2xl p-5 shadow-card mb-5" data-testid="adherence-areas">
      <h3 className="text-sm font-semibold text-foreground">Adesão ao plano</h3>
      <p className="text-[11px] text-muted-foreground mb-3">Feito sobre o previsto nos últimos {days} dias</p>
      {q.isLoading ? <div className="h-24 rounded-xl bg-muted/40 animate-pulse" /> : q.isError ? (
        <p className="text-xs text-danger">Não foi possível carregar sua adesão.</p>
      ) : (
        <ul className="space-y-2.5">
          {(q.data ?? []).map((r) => (
            <li key={r.area} data-testid={`adherence-${r.area}`} className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">{AREA_LABEL[r.area]}</p>
                <p className="text-[11px] text-muted-foreground">{adherenceDetail(r)}</p>
              </div>
              <span className="shrink-0 text-sm font-semibold text-foreground">{adherenceValue(r)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
