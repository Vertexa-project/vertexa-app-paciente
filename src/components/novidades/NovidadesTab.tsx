import { useState } from "react";
import { MsIcon } from "@/components/icons";
import { useOnboardingTutorialControls } from "@/components/onboarding/tutorialContext";
import { useAnnouncements } from "@/hooks/useAnnouncements";
import type { ClinicAnnouncement } from "@/lib/api/novidades";

const LONG_BODY = 240;

function dateText(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function AnnouncementCard({ item }: { item: ClinicAnnouncement }) {
  const long = item.body.length > LONG_BODY;
  const [open, setOpen] = useState(false);
  return (
    <article className="rounded-2xl bg-[#161618] border border-white/5 p-4 min-w-0" data-testid="novidade" data-pinned={item.pinned ? "1" : "0"}>
      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
        {item.pinned && <span className="rounded-full bg-[#FE4927]/15 px-2 py-0.5 font-bold uppercase text-[#FE4927]" data-testid="novidade-fixado">Fixado</span>}
        <span>{dateText(item.published_at)}</span>
      </div>
      <h3 className="mt-1.5 text-base font-display font-bold text-foreground break-words" data-testid="novidade-titulo">{item.title}</h3>
      <p className={`mt-1.5 text-sm text-foreground/90 whitespace-pre-wrap break-words ${long && !open ? "line-clamp-4" : ""}`} data-testid="novidade-texto">{item.body}</p>
      {long && (
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} data-testid="novidade-mais" className="mt-1 min-h-11 pr-4 text-sm font-semibold text-[#FE4927]">{open ? "Ler menos" : "Ler mais"}</button>
      )}
    </article>
  );
}

/** Subaba «Novidades»: o post fixo «Aprenda a usar o app» (sempre no topo, não depende de banco) e os avisos que a clínica publicou. */
export default function NovidadesTab() {
  const tutorial = useOnboardingTutorialControls();
  const { data, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useAnnouncements();
  const items = data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <div className="mt-5 pb-28" data-testid="novidades-tab">
      <button type="button" onClick={tutorial.openTour} data-testid="aprenda-post"
        className="w-full min-h-[88px] flex items-center gap-3.5 rounded-2xl border border-[#FE4927]/40 bg-[#FE4927]/10 p-4 text-left">
        <span className="shrink-0 h-11 w-11 rounded-full bg-[#FE4927] text-white inline-flex items-center justify-center"><MsIcon name="rocket_launch" size={24} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-bold uppercase text-[#FE4927]">Fixado</span>
          <span className="block text-base font-display font-bold text-foreground">Aprenda a usar o app</span>
          <span className="block text-sm text-muted-foreground">Passo a passo rápido pelas telas. Toque para ver.</span>
        </span>
        <MsIcon name="chevron_right" size={22} className="shrink-0 text-muted-foreground" />
      </button>

      <p className="mt-6 mb-3 text-sm font-semibold text-foreground">Avisos da sua clínica</p>
      {isLoading ? (
        <div className="flex flex-col gap-3" data-testid="novidades-loading"><div className="h-28 rounded-2xl bg-white/5 animate-pulse" /><div className="h-28 rounded-2xl bg-white/5 animate-pulse" /></div>
      ) : isError ? (
        <div className="rounded-2xl bg-[#161618] border border-white/5 p-5 text-center" data-testid="novidades-erro">
          <p className="text-sm text-red-400">Não foi possível carregar os avisos da clínica.</p>
          <button type="button" onClick={() => refetch()} className="mt-2 min-h-11 px-4 text-sm text-[#FE4927] font-semibold">Tentar de novo</button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-[#161618] border border-white/5 p-6 text-center" data-testid="novidades-vazio">
          <MsIcon name="notifications" size={32} className="text-muted-foreground mx-auto mb-2" />
          <p className="text-sm font-semibold text-foreground">Ainda não há avisos da sua clínica</p>
          <p className="mt-1 text-sm text-muted-foreground">Quando a clínica publicar uma novidade, ela aparece aqui.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((it) => <AnnouncementCard key={it.id} item={it} />)}
          {hasNextPage && (
            <button type="button" onClick={() => fetchNextPage()} disabled={isFetchingNextPage} data-testid="novidades-mais"
              className="min-h-11 rounded-full border border-white/15 text-sm font-semibold text-foreground disabled:opacity-60">{isFetchingNextPage ? "Carregando…" : "Ver mais avisos"}</button>
          )}
        </div>
      )}
    </div>
  );
}
