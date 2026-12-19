import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ExpeditionCatalogItem } from "@/lib/api";
import { CATALOG_FILTERS, filterCatalog, groupCatalog, modeLabel, statusBadge, type CatalogFilter } from "@/lib/expeditions";
import { localDateKey } from "@/lib/pendingLogic";
import { useCollectiveGoal } from "@/hooks/useExpeditions";
import CollectiveGoalCard from "./CollectiveGoalCard";
import ExpeditionCover from "./ExpeditionCover";

const FromClinic = () => <span className="inline-block rounded-full bg-foreground/10 text-foreground text-[10px] font-semibold px-2 py-0.5 mb-1" data-testid="from-clinic">Da sua clínica</span>;

function MiniCard({ e, onOpen }: { e: ExpeditionCatalogItem; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} data-testid="catalog-card" className="w-[168px] shrink-0 text-left">
      <ExpeditionCover slug={e.slug} src={e.cover_url} className="w-full h-24 rounded-2xl" />
      {e.from_clinic && <div className="mt-2"><FromClinic /></div>}
      <p className={`text-sm font-semibold text-foreground truncate ${e.from_clinic ? "" : "mt-2"}`}>{/^Expedição \d/.test(e.title) ? e.title : e.title.replace(/^Expedição /, "")}</p>
      <p className="text-xs text-muted-foreground truncate">{e.season_label ?? `${e.duration_days} dias · ${modeLabel(e.mode)}`}</p>
      <p className="text-xs font-semibold text-diet" data-testid="exp-goal">{e.goal_meters.toLocaleString("pt-BR")} m até o cume</p>
      {e.completed_at && <p className="text-[11px] font-semibold text-done" data-testid="exp-concluida">Você já chegou ao cume</p>}
    </button>
  );
}

export default function ExploreTab({ catalog }: { catalog: ExpeditionCatalogItem[] }) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<CatalogFilter>("todas");
  const today = localDateKey(new Date());
  const { featured, openNow, upcoming, always } = groupCatalog(filterCatalog(catalog, filter));
  const open = (e: ExpeditionCatalogItem) => navigate(`/expeditions/${e.id}`);
  const nothing = !featured && openNow.length === 0 && upcoming.length === 0 && always.length === 0;
  const collective = useCollectiveGoal(catalog.some((e) => e.slug === "cume-coletivo")).data;
  return (
    <div className="pt-4">
      <div className="flex gap-2 overflow-x-auto -mx-5 px-5 pb-1 [scrollbar-width:none]" role="group" aria-label="Filtrar expedições">
        {CATALOG_FILTERS.map((f) => (
          <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}
            className={`shrink-0 h-9 px-4 rounded-full text-sm font-medium border ${filter === f.key ? "bg-foreground text-background border-foreground" : "bg-surface text-foreground border-foreground/10"}`}>{f.label}</button>
        ))}
      </div>
      {collective?.enabled && collective.goal ? <CollectiveGoalCard goal={collective} /> : null}
      {nothing && <p className="text-sm text-muted-foreground text-center py-10" data-testid="explore-empty">Nenhuma expedição neste filtro.</p>}
      {featured && (
        <button type="button" onClick={() => open(featured)} data-testid="featured-card" className="relative block w-full mt-4 rounded-3xl overflow-hidden text-left">
          <ExpeditionCover slug={featured.slug} src={featured.cover_url} eager className="w-full h-52" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
          {statusBadge(featured, today) && <span className="absolute top-3 left-3 rounded-full bg-brand text-on-action text-[11px] font-bold px-3 py-1 uppercase tracking-wide">{statusBadge(featured, today)}</span>}
          <div className="absolute left-4 right-4 bottom-4">
            {featured.from_clinic && <FromClinic />}
            <p className="text-xl font-display font-bold text-foreground">{featured.title}</p>
            <p className="text-xs text-foreground/80">{featured.season_label ?? `${featured.duration_days} dias`} · {modeLabel(featured.mode)} · {featured.goal_meters.toLocaleString("pt-BR")} m{featured.climbing > 0 ? ` · ${featured.climbing} ${featured.climbing === 1 ? "inscrito" : "inscritos"}` : ""}</p>
          </div>
        </button>
      )}
      {openNow.length > 0 && (
        <section className="mt-6" data-testid="open-now">
          <p className="text-[11px] tracking-[0.14em] text-muted-foreground font-semibold uppercase mb-3">Também abertas agora</p>
          <div className="flex gap-3 overflow-x-auto -mx-5 px-5 pb-1 [scrollbar-width:none]">{openNow.map((e) => <MiniCard key={e.id} e={e} onOpen={() => open(e)} />)}</div>
        </section>
      )}
      {upcoming.length > 0 && (
        <section className="mt-6" data-testid="upcoming">
          <p className="text-[11px] tracking-[0.14em] text-muted-foreground font-semibold uppercase mb-3">Próximas temporadas</p>
          <div className="flex gap-3 overflow-x-auto -mx-5 px-5 pb-1 [scrollbar-width:none]">{upcoming.map((e) => <MiniCard key={e.id} e={e} onOpen={() => open(e)} />)}</div>
        </section>
      )}
      {always.length > 0 && (
        <section className="mt-6" data-testid="always">
          <p className="text-[11px] tracking-[0.14em] text-muted-foreground font-semibold uppercase mb-3">Sempre disponíveis</p>
          <div className="flex gap-3 overflow-x-auto -mx-5 px-5 pb-1 [scrollbar-width:none]">{always.map((e) => <MiniCard key={e.id} e={e} onOpen={() => open(e)} />)}</div>
        </section>
      )}
    </div>
  );
}
