import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ListChecks, PlayCircle } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMarkTourSeen, useTourSeenVersion, useTutorialVideo } from "@/hooks/useOnboardingTutorial";
import { isTourPending, TOUR_VERSION } from "@/lib/onboarding/tourEngine";
import { currentHomeScreenEnv } from "@/lib/onboarding/homeScreen";
import { patientTourSteps } from "./patientTourSteps";
import { TourPopover } from "./TourPopover";
import { TutorialContext, type TutorialControls } from "./tutorialContext";

type Mode = "none" | "choose" | "tour" | "video";

/**
 * Tutorial do app (cartões 1087 e 2578). Abre sozinho o passo a passo uma vez para todo paciente que
 * ainda não o viu (inclusive cadastros antigos); Pular/Esc/Concluir fecham e marcam como visto no
 * servidor. O botão Tutorial do Perfil abre a escolha entre passo a passo e vídeo (se houver).
 */
export function OnboardingTutorialProvider({ children }: { children: ReactNode }) {
  const seen = useTourSeenVersion();
  const video = useTutorialVideo();
  const markSeen = useMarkTourSeen();
  const [mode, setMode] = useState<Mode>("none");
  const autoOpened = useRef(false);
  const pending = isTourPending(seen.data);
  const videoData = video.data ?? null;
  // Passo da tela de início conforme o aparelho (Quadro #3121); o aparelho não muda na mesma visita.
  const steps = useMemo(() => patientTourSteps(currentHomeScreenEnv()), []);

  useEffect(() => {
    if (pending && !autoOpened.current) {
      autoOpened.current = true;
      setMode("tour");
    }
  }, [pending]);

  const closeTour = useCallback(() => {
    setMode("none");
    if (pending && !markSeen.isPending) markSeen.mutate(TOUR_VERSION);
  }, [pending, markSeen]);

  const seenSettled = seen.isSuccess || seen.isError;
  const busy = !seenSettled || pending || mode !== "none";
  const controls = useMemo<TutorialControls>(
    () => ({ available: true, hasVideo: Boolean(videoData), open: () => setMode("choose"), openTour: () => setMode("tour"), busy }),
    [videoData, busy],
  );

  return (
    <TutorialContext.Provider value={controls}>
      {children}
      {mode === "tour" ? <TourPopover steps={steps} onClose={closeTour} /> : null}
      <Dialog open={mode === "choose"} onOpenChange={(next) => !next && setMode("none")}>
        <DialogContent
          className="w-[calc(100%-1.5rem)] max-w-sm gap-3 rounded-2xl p-4"
          data-testid="tutorial-chooser"
        >
          <DialogHeader className="pr-6 text-left">
            <DialogTitle className="text-lg">Tutorial</DialogTitle>
            <DialogDescription>Como você quer aprender a usar o app?</DialogDescription>
          </DialogHeader>
          <button
            type="button"
            onClick={() => setMode("tour")}
            className="flex min-h-12 w-full items-center gap-3 rounded-xl bg-primary px-4 text-left text-base font-semibold text-primary-foreground"
          >
            <ListChecks size={20} aria-hidden /> Ver passo a passo
          </button>
          {videoData ? (
            <button
              type="button"
              onClick={() => setMode("video")}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-border px-4 text-left text-base font-semibold"
            >
              <PlayCircle size={20} aria-hidden /> Ver vídeo
            </button>
          ) : null}
        </DialogContent>
      </Dialog>
      {videoData ? (
        <Dialog open={mode === "video"} onOpenChange={(next) => !next && setMode("none")}>
          <DialogContent
            className="w-[calc(100%-1.5rem)] max-w-md gap-3 rounded-2xl p-4"
            data-testid="onboarding-tutorial"
          >
            <DialogHeader className="pr-6 text-left">
              <DialogTitle className="text-lg">{videoData.title || "Bem-vindo à Vertexa"}</DialogTitle>
              <DialogDescription>Um vídeo curto para você usar o app sozinho.</DialogDescription>
            </DialogHeader>
            {videoData.kind === "youtube" ? (
              <iframe
                key={videoData.src}
                src={videoData.src}
                title="Vídeo do tutorial"
                allow="accelerometer; encrypted-media; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                className="aspect-video w-full rounded-xl bg-black"
              />
            ) : (
              <video
                key={videoData.src}
                src={videoData.src}
                controls
                playsInline
                preload="metadata"
                className="max-h-[60vh] w-full rounded-xl bg-black"
                aria-label="Vídeo do tutorial"
              />
            )}
          </DialogContent>
        </Dialog>
      ) : null}
    </TutorialContext.Provider>
  );
}
