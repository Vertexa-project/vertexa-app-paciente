import { createContext, useContext } from "react";

/** Quadro #3297: atalho "Adicionar à tela de início" do Perfil. */
export interface InstallTutorialControls {
  /** Mostra o atalho? (configuração ligada, celular e app ainda não aberto pelo ícone). */
  available: boolean;
  /** Abre o tutorial direto na variante deste aparelho. */
  open: () => void;
}

export const InstallTutorialContext = createContext<InstallTutorialControls>({ available: false, open: () => {} });

export function useInstallTutorial(): InstallTutorialControls {
  return useContext(InstallTutorialContext);
}
