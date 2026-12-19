import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { MsIcon } from "@/components/icons";
import BottomNav from "@/components/BottomNav";
import AltitudeCard from "@/components/expeditions/AltitudeCard";
import SubindoTab from "@/components/expeditions/SubindoTab";
import ExploreTab from "@/components/expeditions/ExploreTab";
import CordadasTab from "@/components/cordadas/CordadasTab";
import ComunidadeTab from "@/components/mural/ComunidadeTab";
import NovidadesTab from "@/components/novidades/NovidadesTab";
import SelosTab from "@/components/conquistas/SelosTab";
import { useExpeditionsHub } from "@/hooks/useExpeditions";
import { useMuralUnread } from "@/hooks/useMural";

const TABS = [{ key: "subindo", label: "Subindo" }, { key: "explorar", label: "Explorar" }, { key: "cordadas", label: "Cordadas" }, { key: "comunidade", label: "Comunidade" }, { key: "novidades", label: "Novidades" }, { key: "selos", label: "Selos" }] as const;
type TabKey = (typeof TABS)[number]["key"];

export default function Expeditions() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const initial = (TABS.find((t) => t.key === params.get("aba"))?.key ?? "subindo") as TabKey;
  const [tab, setTabState] = useState<TabKey>(initial);
  const { data, isLoading, isError, refetch } = useExpeditionsHub();
  const unread = useMuralUnread(!!data?.enabled);
  const cordadaNew = (unread.data?.cordadas ?? []).reduce((n, c) => n + c.count, 0);
  const badge = (n: number, testId: string, label: string) => n > 0 && <span className="absolute -top-1 right-0 inline-flex min-w-[18px] h-[18px] px-1 items-center justify-center rounded-full bg-action text-on-action text-[10px] font-bold" data-testid={testId} aria-label={label}>{n}</span>;
  const setTab = (k: TabKey) => { setTabState(k); setParams(k === "subindo" ? {} : { aba: k }, { replace: true }); };

  return (
    <div className="min-h-screen bg-canvas pb-40 overflow-x-hidden">
      <div className="max-w-[430px] mx-auto px-5 pt-14">
        <h1 className="text-[34px] leading-none font-display font-bold text-foreground">Expedições</h1>
        <div role="tablist" aria-label="Expedições" className="grid grid-cols-[1fr_1fr_1.1fr_1.45fr_1.25fr_minmax(46px,0.85fr)] gap-0.5 mt-5 p-1 rounded-2xl bg-surface border border-foreground/5">
          {TABS.map((t) => (
            <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
              className={`relative h-11 rounded-xl text-[11px] font-medium px-0 min-w-0 whitespace-nowrap ${tab === t.key ? "bg-foreground/10 text-foreground" : "text-muted-foreground"}`}>{t.label}{t.key === "cordadas" && (data?.pending_invites ?? 0) > 0 && <span className="absolute -top-1 right-0 inline-flex min-w-[18px] h-[18px] px-1 items-center justify-center rounded-full bg-action text-on-action text-[10px] font-bold" data-testid="invites-badge" aria-label={`${data?.pending_invites} convite(s) para você`}>{data?.pending_invites}</span>}{t.key === "cordadas" && (data?.pending_invites ?? 0) === 0 && badge(cordadaNew, "cordadas-new-badge", `${cordadaNew} mensagem(ns) nova(s) nas cordadas`)}{t.key === "comunidade" && badge(unread.data?.community ?? 0, "community-new-badge", `${unread.data?.community} mensagem(ns) nova(s) na comunidade`)}</button>
          ))}
        </div>

        {tab === "novidades" ? (
          <NovidadesTab />
        ) : isLoading ? (
          <div className="mt-6 flex flex-col gap-3" data-testid="exp-loading"><div className="h-28 rounded-3xl bg-foreground/5 animate-pulse" /><div className="h-40 rounded-3xl bg-foreground/5 animate-pulse" /></div>
        ) : isError ? (
          <div className="mt-10 text-center"><p className="text-sm text-danger">Não foi possível carregar as expedições.</p><button type="button" onClick={() => refetch()} className="mt-3 text-sm text-action-text font-semibold">Tentar de novo</button></div>
        ) : !data || !data.enabled ? (
          <div className="mt-10 rounded-3xl bg-surface border border-foreground/5 p-8 text-center" data-testid="exp-off">
            <MsIcon name="landscape" size={40} className="text-muted-foreground mx-auto mb-3" />
            <p className="text-base font-display font-bold text-foreground">Expedições ainda não estão ativas na sua clínica</p>
            <button type="button" onClick={() => navigate("/home")} className="mt-4 text-sm text-action-text font-semibold">Voltar para a Hoje</button>
          </div>
        ) : tab === "subindo" ? (
          <><div className="mt-5"><AltitudeCard altitude={data.altitude} /></div><SubindoTab active={data.active} completed={data.completed ?? []} onExplore={() => setTab("explorar")} /></>
        ) : tab === "explorar" ? (
          <ExploreTab catalog={data.catalog} />
        ) : tab === "cordadas" ? (
          <CordadasTab catalog={data.catalog} />
        ) : tab === "comunidade" ? (
          <ComunidadeTab />
        ) : (
          <SelosTab />
        )}
      </div>
      <BottomNav />
    </div>
  );
}
