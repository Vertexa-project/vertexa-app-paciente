import { MsArrowBack as ArrowLeft, MsChevronRight as ChevronRight } from "@/components/icons";
import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Download, Share2, Copy, Dumbbell, Trophy, Flame, TrendingUp, Camera, Award, Target, Zap, Image as ImageIcon, MessageSquare } from "lucide-react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ComingSoonBadge } from "@/components/ComingSoonLock";
import ClinicBadge from "@/components/ClinicBadge";
import { useClinicBrand } from "@/hooks/useClinicBrand";
import { useExpeditionsHub } from "@/hooks/useExpeditions";
import { postMural } from "@/lib/api";
import { muralErrorMessage } from "@/lib/mural";
import { shareOrDownload } from "@/lib/weeklyCard";
import { dateLabel, drawWorkoutShare, loadWorkoutShare, muralTextForWorkout, workoutShareFilename, workoutStats, type WorkoutShareData } from "@/lib/workoutShare";

type TemplateType = 'workout' | 'evolution' | 'challenge' | 'achievement';
type FormatType = 'story' | 'feed' | 'whatsapp';


const templates: { type: TemplateType; label: string; icon: React.ReactNode; desc: string }[] = [
  { type: 'workout', label: 'Treino concluído', icon: <Dumbbell size={20} />, desc: 'Compartilhe que finalizou o treino do dia' },
  { type: 'evolution', label: 'Evolução', icon: <TrendingUp size={20} />, desc: 'Mostre seu comparativo ou marco de evolução' },
  { type: 'achievement', label: 'Conquista', icon: <Award size={20} />, desc: 'Celebre uma meta batida ou marco de constância' },
];

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ShareStory() {
  const { data: brand } = useClinicBrand();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialType = (searchParams.get('type') as TemplateType) || null;

  const [selectedTemplate, setSelectedTemplate] = useState<TemplateType | null>(initialType);
  const [selectedFormat, setSelectedFormat] = useState<FormatType>('story');
  const [showPreview, setShowPreview] = useState(!!initialType);

  const location = useLocation();
  const hub = useExpeditionsHub();
  const workoutData = useMemo<WorkoutShareData | null>(() => {
    const d = (location.state as { workoutShare?: WorkoutShareData } | null)?.workoutShare ?? loadWorkoutShare();
    return d ? { ...d, clinicName: d.clinicName ?? brand?.name ?? null } : null;
  }, [location.state, brand?.name]);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState<"share" | "download" | "post" | null>(null);
  const [confirmPost, setConfirmPost] = useState(false);
  const [posted, setPosted] = useState(false);
  useEffect(() => { setMsg(null); }, [selectedFormat]);

  const communityOn = hub.data?.enabled === true;
  const isWorkout = selectedTemplate === 'workout';
  const noWorkout = isWorkout && !workoutData;

  const onShare = async (download: boolean) => {
    if (!workoutData) return;
    setMsg(null); setBusy(download ? "download" : "share");
    try {
      const blob = await drawWorkoutShare(workoutData, selectedFormat);
      if (!blob) { setMsg({ kind: "error", text: "Não foi possível gerar a imagem neste aparelho." }); return; }
      const name = workoutShareFilename(workoutData, selectedFormat);
      if (download) { downloadBlob(blob, name); setMsg({ kind: "ok", text: "Imagem salva no seu aparelho." }); return; }
      const r = await shareOrDownload(blob, name, "Treino concluído");
      if (r === "shared") setMsg({ kind: "ok", text: "Treino compartilhado." });
      else if (r === "downloaded") setMsg({ kind: "ok", text: "Seu aparelho não abre o compartilhamento. A imagem foi salva para você postar." });
    } catch {
      setMsg({ kind: "error", text: "Não foi possível compartilhar agora. Tente baixar a imagem." });
    } finally { setBusy(null); }
  };

  const onPost = async () => {
    if (!workoutData) return;
    setMsg(null); setBusy("post");
    try {
      await postMural("comunidade", null, muralTextForWorkout(workoutData));
      setPosted(true); setConfirmPost(false);
      setMsg({ kind: "ok", text: "Publicado no mural da sua clínica." });
    } catch (e) {
      setMsg({ kind: "error", text: muralErrorMessage(e) });
    } finally { setBusy(null); }
  };

  const selectTemplate = (type: TemplateType) => {
    setSelectedTemplate(type);
    setShowPreview(true);
  };

  // ── Share card renderers ──

  const renderWorkoutCard = () => {
    const d = workoutData;
    if (!d) return null;
    const stats = workoutStats(d);
    return (
      <div data-testid="workout-card" className={`relative w-full ${selectedFormat === 'story' ? 'aspect-[9/16]' : 'aspect-square'} rounded-2xl overflow-hidden bg-gradient-to-br from-background via-card to-background border border-border`}>
        <div className="absolute top-0 inset-x-0 h-1/3 bg-gradient-to-b from-primary/20 via-primary/5 to-transparent" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,hsl(var(--primary)/0.15),transparent_60%)]" />
        <div className="relative h-full flex flex-col justify-between p-5">
          <div className="text-center">
            <p className="text-[10px] font-medium text-primary/80 uppercase tracking-widest mb-1">Acompanhamento profissional</p>
            {d.clinicName && <p className="text-sm font-bold text-foreground truncate">{d.clinicName}</p>}
          </div>
          <div className="flex flex-col items-center justify-center gap-3 text-center">
            <div className="w-14 h-14 rounded-2xl bg-primary/15 flex items-center justify-center"><Dumbbell size={28} className="text-primary" /></div>
            <p className="text-2xl font-bold text-foreground">Treino concluído</p>
            <p className="text-sm text-muted-foreground px-2">{d.title}</p>
            <div className="flex items-center justify-center gap-5 mt-1">
              {stats.map((st) => (
                <div key={st.label} className="text-center">
                  <p className="text-lg font-bold text-primary">{st.value}</p>
                  <p className="text-[10px] text-muted-foreground">{st.label}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="text-center">
            <p className="text-[10px] text-muted-foreground">{dateLabel(d.dateISO)}</p>
            <p className="text-[10px] font-semibold text-muted-foreground/60 tracking-wider">via VERTEXA</p>
          </div>
        </div>
      </div>
    );
  };

  const renderEvolutionCard = () => (
    <div className="relative w-full aspect-[9/16] rounded-2xl overflow-hidden bg-gradient-to-br from-background via-card to-background border border-border">
      <div className="absolute top-0 inset-x-0 h-1/3 bg-gradient-to-b from-primary/15 via-primary/5 to-transparent" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_30%,hsl(var(--primary)/0.1),transparent_60%)]" />

      <div className="relative h-full flex flex-col justify-between p-6">
        <div>
          <p className="text-[10px] font-medium text-primary/80 uppercase tracking-widest mb-1">Acompanhamento profissional</p>
          <ClinicBadge showSignature={false} className="mt-1" />
        </div>

        <div className="flex-1 flex flex-col items-center justify-center gap-5 py-6">
          <p className="text-xs font-semibold text-primary uppercase tracking-wider">Evolução mensal</p>

          {/* Before/After placeholders */}
          <div className="flex items-center gap-3 w-full">
            <div className="flex-1 aspect-[3/4] rounded-xl bg-secondary border border-border flex flex-col items-center justify-center gap-2">
              <Camera size={24} className="text-muted-foreground/40" />
              <p className="text-[10px] text-muted-foreground/50">Antes</p>
              <p className="text-[9px] text-muted-foreground/30">Abr 2026</p>
            </div>
            <div className="flex flex-col items-center gap-1">
              <ChevronRight size={16} className="text-primary/40" />
            </div>
            <div className="flex-1 aspect-[3/4] rounded-xl bg-secondary border border-primary/20 flex flex-col items-center justify-center gap-2">
              <Camera size={24} className="text-primary/40" />
              <p className="text-[10px] text-primary/60">Depois</p>
              <p className="text-[9px] text-muted-foreground/30">Mai 2026</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 w-full mt-2">
            <div className="text-center p-2.5 rounded-lg bg-secondary/60 border border-border">
              <p className="text-sm font-bold text-foreground">-2.4</p>
              <p className="text-[9px] text-muted-foreground">kg perdidos</p>
            </div>
            <div className="text-center p-2.5 rounded-lg bg-secondary/60 border border-border">
              <p className="text-sm font-bold text-foreground">+1.8</p>
              <p className="text-[9px] text-muted-foreground">kg massa</p>
            </div>
            <div className="text-center p-2.5 rounded-lg bg-secondary/60 border border-border">
              <p className="text-sm font-bold text-foreground">92%</p>
              <p className="text-[9px] text-muted-foreground">adesão</p>
            </div>
          </div>
        </div>

        <div className="flex items-end justify-between">
          
          <div className="text-right">
            <p className="text-[9px] text-muted-foreground/60 tracking-wide">via</p>
            <p className="text-[10px] font-semibold text-muted-foreground/50 tracking-wider">VERTEXA</p>
          </div>
        </div>
      </div>
    </div>
  );

  const renderAchievementCard = () => (
    <div className="relative w-full aspect-[9/16] rounded-2xl overflow-hidden bg-gradient-to-br from-background via-card to-background border border-border">
      <div className="absolute top-0 inset-x-0 h-1/3 bg-gradient-to-b from-primary/18 via-primary/5 to-transparent" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_25%,hsl(var(--primary)/0.18),transparent_55%)]" />

      <div className="relative h-full flex flex-col justify-between p-6">
        <div>
          <p className="text-[10px] font-medium text-primary/80 uppercase tracking-widest mb-1">Acompanhamento profissional</p>
          <ClinicBadge showSignature={false} className="mt-1" />
        </div>

        <div className="flex-1 flex flex-col items-center justify-center gap-4 py-8">
          <div className="relative">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 border-2 border-primary/25 flex items-center justify-center">
              <Award size={44} className="text-primary" />
            </div>
            <div className="absolute -top-1 -right-1 w-8 h-8 rounded-full bg-primary flex items-center justify-center">
              <Zap size={16} className="text-primary-foreground" />
            </div>
          </div>

          <div className="text-center">
            <p className="text-xl font-bold text-foreground mb-1">30 dias de constância</p>
            <p className="text-sm text-muted-foreground">Meta batida com sucesso</p>
          </div>

          <div className="flex items-center gap-4 mt-2">
            <div className="text-center px-4 py-2.5 rounded-xl bg-secondary/60 border border-border">
              <p className="text-sm font-bold text-primary">100%</p>
              <p className="text-[9px] text-muted-foreground">semanas completas</p>
            </div>
            <div className="text-center px-4 py-2.5 rounded-xl bg-secondary/60 border border-border">
              <p className="text-sm font-bold text-foreground">28</p>
              <p className="text-[9px] text-muted-foreground">treinos feitos</p>
            </div>
          </div>

          <div className="px-4 py-2 rounded-full bg-primary/10 border border-primary/15 mt-1">
            <p className="text-[11px] font-medium text-primary flex items-center gap-1.5">
              <Target size={12} /> Adesão real ao acompanhamento
            </p>
          </div>
        </div>

        <div className="flex items-end justify-between">
          <p className="text-[10px] text-muted-foreground">Maio 2026</p>
          <div className="text-right">
            <p className="text-[9px] text-muted-foreground/60 tracking-wide">via</p>
            <p className="text-[10px] font-semibold text-muted-foreground/50 tracking-wider">VERTEXA</p>
          </div>
        </div>
      </div>
    </div>
  );

  const renderCard = () => {
    switch (selectedTemplate) {
      case 'workout': return renderWorkoutCard();
      case 'evolution': return renderEvolutionCard();
      case 'achievement': return renderAchievementCard();
      default: return null;
    }
  };

  const getShareLabel = () => {
    switch (selectedTemplate) {
      case 'workout': return 'Compartilhar treino';
      case 'evolution': return 'Compartilhar evolução';
      case 'challenge': return 'Compartilhar resultado';
      case 'achievement': return 'Compartilhar conquista';
      default: return 'Compartilhar';
    }
  };

  // ── Template selection screen ──
  const renderSelector = () => (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen bg-background p-4 pb-24">
      <div className="max-w-[430px] mx-auto">
        <button onClick={() => navigate(-1)} aria-label="Voltar" className="mb-6 p-2 -ml-2 min-w-[44px] min-h-[44px]">
          <ArrowLeft size={24} className="text-foreground" />
        </button>

        <h1 className="text-2xl font-bold text-foreground mb-1">Compartilhar</h1>
        <p className="text-muted-foreground text-sm mb-8">Escolha o que você quer compartilhar</p>

        <div className="space-y-3">
          {templates.map((t, i) => (
            <motion.button
              key={t.type}
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: i * 0.08 }}
              onClick={() => selectTemplate(t.type)}
              className="w-full flex items-center gap-4 p-4 rounded-xl bg-card border border-border hover:border-primary/30 transition-colors text-left"
            >
              <div className="w-12 h-12 rounded-xl bg-primary/12 flex items-center justify-center text-primary">
                {t.icon}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground">{t.label}</p>
                <p className="text-xs text-muted-foreground">{t.desc}</p>
              </div>
              <ChevronRight size={18} className="text-muted-foreground shrink-0" />
            </motion.button>
          ))}
        </div>

        {/* Info block */}
        <motion.div
          initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.4 }}
          className="mt-8 p-4 rounded-xl bg-gradient-to-r from-primary/8 to-transparent border border-primary/10"
        >
          <div className="flex items-start gap-3">
            <Share2 size={18} className="text-primary mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-foreground mb-1">Peças prontas para compartilhar</p>
              <p className="text-xs text-muted-foreground">Compartilhe nos stories, feed ou WhatsApp com a identidade da sua clínica. Bonito, discreto e profissional.</p>
            </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );

  // ── Preview screen ──
  const renderPreview = () => (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen bg-background pb-8">
      <div className="max-w-[430px] mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <button onClick={() => { setShowPreview(false); setSelectedTemplate(null); }} aria-label="Voltar" className="p-1 min-w-[44px] min-h-[44px] flex items-center justify-center">
            <ArrowLeft size={22} className="text-foreground" />
          </button>
          <span className="text-sm font-semibold text-foreground">Prévia</span>
          <div className="w-8" />
        </div>

        <div className="p-4 space-y-5">
          {/* Format selector */}
          <div className="flex items-center gap-2">
            {([
              { key: 'story' as FormatType, label: 'Story' },
              { key: 'feed' as FormatType, label: 'Feed' },
              { key: 'whatsapp' as FormatType, label: 'WhatsApp' },
            ]).map(f => (
              <button
                key={f.key}
                onClick={() => setSelectedFormat(f.key)}
                className={`px-4 min-h-[44px] rounded-full text-xs font-semibold transition-colors ${
                  selectedFormat === f.key
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-secondary text-muted-foreground'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Card preview */}
          <div className={`mx-auto transition-all ${
            selectedFormat === 'story' ? 'max-w-[280px]' :
            selectedFormat === 'feed' ? 'max-w-[320px]' : 'max-w-[300px]'
          }`}>
            <AnimatePresence mode="wait">
              <motion.div
                key={selectedTemplate}
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                transition={{ duration: 0.25 }}
              >
                {renderCard()}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Branding info */}
          <div className="p-3 rounded-xl bg-card border border-border flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <ImageIcon size={16} className="text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-medium text-foreground">Branding da clínica aplicado</p>
              <p className="text-[10px] text-muted-foreground">{brand?.name ?? "Sua clínica"} · Vertexa como assinatura</p>
            </div>
          </div>

          {noWorkout ? (
            <p role="status" data-testid="no-workout" className="text-sm text-muted-foreground text-center">Conclua um treino para gerar a imagem e compartilhar.</p>
          ) : isWorkout ? (
            <div className="space-y-3 pt-2">
              <button type="button" disabled={busy !== null} onClick={() => void onShare(false)} data-testid="share-btn"
                className="w-full min-h-[48px] py-3.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60">
                <Share2 size={18} /> {busy === "share" ? "Gerando imagem…" : "Compartilhar treino"}
              </button>
              <button type="button" disabled={busy !== null} onClick={() => void onShare(true)} data-testid="download-btn"
                className="w-full min-h-[44px] py-3 rounded-xl bg-secondary text-foreground font-medium text-sm flex items-center justify-center gap-2 disabled:opacity-60">
                <Download size={16} /> {busy === "download" ? "Gerando imagem…" : "Baixar imagem"}
              </button>

              {confirmPost && workoutData ? (
                <div className="rounded-xl bg-card border border-border p-3 space-y-3" data-testid="post-confirm">
                  <p className="text-xs text-muted-foreground">Vai aparecer no mural da sua clínica, só com seu apelido e avatar:</p>
                  <p className="text-sm text-foreground" data-testid="post-text">{muralTextForWorkout(workoutData)}</p>
                  <div className="flex gap-3">
                    <button type="button" disabled={busy !== null} onClick={() => setConfirmPost(false)} className="flex-1 min-h-[44px] rounded-xl bg-secondary text-foreground text-sm font-medium disabled:opacity-60">Cancelar</button>
                    <button type="button" disabled={busy !== null} onClick={() => void onPost()} data-testid="post-confirm-btn" className="flex-1 min-h-[44px] rounded-xl bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-60">{busy === "post" ? "Publicando…" : "Publicar"}</button>
                  </div>
                </div>
              ) : (
                <button type="button" disabled={busy !== null || !communityOn || posted} onClick={() => { setMsg(null); setConfirmPost(true); }} data-testid="post-btn"
                  className="w-full min-h-[44px] py-3 rounded-xl border border-primary/40 text-primary font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60">
                  <MessageSquare size={16} /> {posted ? "Publicado no mural" : "Postar no mural"}
                </button>
              )}
              {!hub.isLoading && !communityOn && <p className="text-xs text-muted-foreground text-center" data-testid="no-community">Sua clínica ainda não ativou a comunidade. Quando ela ativar, você poderá postar seu treino no mural.</p>}
              {msg && <p role={msg.kind === "error" ? "alert" : "status"} data-testid="share-msg" className={`text-xs text-center ${msg.kind === "error" ? "text-red-400" : "text-[#34C77B]"}`}>{msg.text}</p>}
            </div>
          ) : (
            <div className="space-y-3 pt-2">
              <button disabled aria-disabled aria-label={`${getShareLabel()} — em breve`}
                className="w-full min-h-[44px] py-3.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm flex items-center justify-center gap-2 opacity-50 cursor-not-allowed">
                <Share2 size={18} /> {getShareLabel()} <ComingSoonBadge />
              </button>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );

  return (
    <AnimatePresence mode="wait">
      {showPreview && selectedTemplate ? renderPreview() : renderSelector()}
    </AnimatePresence>
  );
}