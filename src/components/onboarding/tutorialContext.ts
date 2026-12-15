import { createContext, useContext } from "react";

export interface TutorialControls {
  /** O botão Tutorial está sempre disponível: o passo a passo não depende de vídeo. */
  available: boolean;
  /** true quando há vídeo publicado para este público. */
  hasVideo: boolean;
  /** Abre a escolha: ver passo a passo ou (se houver) ver vídeo. */
  open: () => void;
  /** Abre direto o passo a passo (sem a escolha com o vídeo): usado pelo post «Aprenda a usar o app» das Novidades. */
  openTour: () => void;
}

export const TutorialContext = createContext<TutorialControls>({
  available: false,
  hasVideo: false,
  open: () => {},
  openTour: () => {},
});

export function useOnboardingTutorialControls(): TutorialControls {
  return useContext(TutorialContext);
}
