import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { MsIcon } from "@/components/icons";
import BottomNav from "@/components/BottomNav";
import AltitudeCard from "@/components/expeditions/AltitudeCard";
import SubindoTab from "@/components/expeditions/SubindoTab";
import ExploreTab from "@/components/expeditions/ExploreTab";
import { useExpeditionsHub } from "@/hooks/useExpeditions";

const TABS = [{ key: "subindo", label: "Subindo" }, { key: "explorar", label: "Explorar" }, { key: "cordadas", label: "Cordadas" }, { key: "selos", label: "Selos" }] as const;
type TabKey = (typeof TABS)[number]["key"];

function SoonNotice({ icon, title, text }: { icon: "groups" | "award_star"; title: string; text: string }) {
  return (
    <div className="mt-10 rounded-3xl bg-[#161618] border border-white/5 p-8 text-center" data-testid="soon-notice">
      <MsIcon name={icon} size={40} className="text-[#5B8CFF] mx-auto mb-3" />
      <span className="inline-block text-[11px] font-bold tracking-wide uppercase rounded-full bg-white/10 px-3 py-1 text-muted-foreground mb-2">Em breve</span>
      <p className="text-base font-display font-bold text-foreground">{title}</p>
      <p className="text-sm text-muted-foreground mt-1">{text}</p>
    </div>
  );
}

export default function Expeditions() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const initial = (TABS.find((t) => t.key === params.get("aba"))?.key ?? "subindo") as TabKey;
  const [tab, setTabState] = useState<TabKey>(initial);
  const { data, isLoading, isError, refetch } = useExpeditionsHub();
  const setTab = (k: TabKey) => { setTabState(k); setParams(k === "subindo" ? {} : { aba: k }, { replace: true }); };

  return (
    <div className="min-h-screen bg-[#0B0B0C] pb-40 overflow-x-hidden">
      <div className="max-w-[430px] mx-auto px-5 pt-14">
        <h1 className="text-[34px] leading-none font-display font-bold text-foreground">Expedições</h1>
        <div role="tablist" aria-label="Expedições" className="grid grid-cols-4 gap-1 mt-5 p-1 rounded-2xl bg-[#161618] border border-white/5">
          {TABS.map((t) => (
            <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
              className={`h-10 rounded-xl text-sm font-medium ${tab === t.key ? "bg-white/10 text-foreground" : "text-muted-foreground"}`}>{t.label}</button>
          ))}
        </div>

        {isLoading ? (
          <div className="mt-6 flex flex-col gap-3" data-testid="exp-loading"><div className="h-28 rounded-3xl bg-white/5 animate-pulse" /><div className="h-40 rounded-3xl bg-white/5 animate-pulse" /></div>
        ) : isError ? (
          <div className="mt-10 text-center"><p className="text-sm text-red-400">Não foi possível carregar as expedições.</p><button type="button" onClick={() => refetch()} className="mt-3 text-sm text-[#FE4927] font-semibold">Tentar de novo</button></div>
        ) : !data || !data.enabled ? (
          <div className="mt-10 rounded-3xl bg-[#161618] border border-white/5 p-8 text-center" data-testid="exp-off">
            <MsIcon name="landscape" size={40} className="text-muted-foreground mx-auto mb-3" />
            <p className="text-base font-display font-bold text-foreground">Expedições ainda não estão ativas na sua clínica</p>
            <button type="button" onClick={() => navigate("/home")} className="mt-4 text-sm text-[#FE4927] font-semibold">Voltar para a Hoje</button>
          </div>
        ) : tab === "subindo" ? (
          <><div className="mt-5"><AltitudeCard altitude={data.altitude} /></div><SubindoTab active={data.active} onExplore={() => setTab("explorar")} /></>
        ) : tab === "explorar" ? (
          <ExploreTab catalog={data.catalog} />
        ) : tab === "cordadas" ? (
          <SoonNotice icon="groups" title="Cordadas" text="Subir em grupo com quem você convidar está chegando. Por enquanto, suba sozinho." />
        ) : (
          <SoonNotice icon="award_star" title="Selos" text="Os selos de cada cume e as medalhas estão chegando." />
        )}
      </div>
      <BottomNav />
    </div>
  );
}
