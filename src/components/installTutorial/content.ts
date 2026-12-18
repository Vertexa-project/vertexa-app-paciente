/**
 * Textos do tutorial da tela de início (Quadro #3297, especificação seção 4). `**texto**` sai em
 * negrito: é o nome do botão onde o paciente toca.
 */
import type { InstallVariant } from "@/lib/installTutorial/detect";

export type HintKind =
  | "safari-share"
  | "share-list"
  | "web-app-add"
  | "home-icon"
  | "chrome-menu"
  | "chrome-add"
  | "confirm-install"
  | "samsung-install"
  | "samsung-menu"
  | "samsung-add-to"
  | "samsung-confirm";

export interface InstallStep {
  text: string;
  hint: HintKind;
}

export const INTRO = {
  title: "Deixe o Vertexa na sua tela de início",
  text: "Assim você abre o Vertexa com um toque, igual a um aplicativo. Leva menos de 1 minuto.",
};

export const DONE_TOAST = "Ótimo! Da próxima vez, abra o Vertexa pelo ícone.";

export const VARIANT_TITLE: Record<InstallVariant, string> = {
  A: "No iPhone, pelo Safari",
  B: "Abra o Vertexa no Safari",
  C: "Abra o Vertexa no navegador",
  D: "Instale o Vertexa no seu celular",
  E: "No Samsung Internet",
  F: "No Chrome",
};

export const STEPS: Partial<Record<InstallVariant, InstallStep[]>> = {
  A: [
    {
      text: "Toque no botão **Compartilhar** (quadrado com uma seta para cima). Se não aparecer, toque nos três pontinhos (…) ao lado do endereço e depois em **Compartilhar**.",
      hint: "safari-share",
    },
    {
      text: "Role a lista para baixo e toque em **Adicionar à Tela de Início**. Se não estiver visível, toque em **Ver Mais**.",
      hint: "share-list",
    },
    {
      text: "Se aparecer **Abrir como App Web**, deixe ligado. Depois toque em **Adicionar**, no canto de cima.",
      hint: "web-app-add",
    },
    {
      text: "Pronto! Feche o Safari e abra o Vertexa pelo novo ícone laranja. Se pedir, entre com seu login mais uma vez.",
      hint: "home-icon",
    },
  ],
  E: [
    {
      text: "Se aparecer um ícone de instalar (quadradinho com seta para baixo) na barra de endereço, toque nele e depois em **Instalar**.",
      hint: "samsung-install",
    },
    { text: "Se não aparecer, toque no menu (três linhas **≡**, no canto de baixo à direita).", hint: "samsung-menu" },
    { text: "Toque em **Adicionar página a** e depois em **Tela inicial**.", hint: "samsung-add-to" },
    { text: "Confirme em **Adicionar**. Pronto! Abra o Vertexa pelo novo ícone.", hint: "samsung-confirm" },
  ],
  F: [
    { text: "Toque nos três pontinhos (**⋮**) no canto de cima à direita.", hint: "chrome-menu" },
    { text: "Toque em **Adicionar à tela inicial** (em alguns celulares aparece **Instalar app**).", hint: "chrome-add" },
    { text: "Toque em **Instalar** ou **Adicionar** para confirmar.", hint: "confirm-install" },
    { text: "Pronto! O ícone do Vertexa aparece na tela (ou na lista de apps). Abra por ele.", hint: "home-icon" },
  ],
};

export const TEXT_B =
  "Para adicionar o Vertexa à tela de início, você precisa estar no Safari (a bússola azul). Toque em “Copiar link”, abra o Safari, cole na barra de endereço e entre na sua conta.";
export const TEXT_B_IN_APP = "Ou toque nos três pontinhos deste app e escolha **Abrir no navegador**.";
export const TEXT_C =
  "Toque nos três pontinhos (**⋮**) deste app e escolha **Abrir no Chrome** ou **Abrir no navegador**. Depois entre na sua conta e siga o passo a passo.";
export const TEXT_D = "Toque em **Instalar** e confirme. O ícone do Vertexa vai aparecer na sua tela.";
export const SAMSUNG_HINT = "Usa Samsung Internet? Toque aqui";
export const NAMES_NOTE = "Os nomes dos botões podem mudar um pouco conforme a versão do celular e do navegador.";

/** Divide `**negrito**` em pedaços para a tela. */
export function splitBold(text: string): { text: string; bold: boolean }[] {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part) => (part.startsWith("**") && part.endsWith("**") ? { text: part.slice(2, -2), bold: true } : { text: part, bold: false }));
}
