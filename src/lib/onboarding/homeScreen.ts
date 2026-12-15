/**
 * Passo "Vertexa na tela de início" do tutorial (Quadro #3121). Enquanto o app não está nas
 * lojas, o paciente coloca o atalho na tela de início pelo navegador. O texto muda conforme o
 * aparelho: iPhone (Safari), Android (Chrome), aberto dentro do WhatsApp/Instagram (precisa
 * abrir no navegador antes) ou já aberto pelo atalho (passo some). Funções puras, sem React.
 */
import type { TourStep } from "./tourEngine";

export type HomeScreenEnv = "installed" | "in-app" | "ios" | "android" | "other";

/** Navegadores embutidos de apps (WhatsApp, Instagram, Facebook...) não deixam adicionar à tela de início. */
const IN_APP_UA = /WhatsApp|Instagram|FBAN|FBAV|FB_IAB|Line\/|TikTok|Telegram/i;

export function detectHomeScreenEnv(ua: string, standalone: boolean): HomeScreenEnv {
  if (standalone) return "installed";
  if (IN_APP_UA.test(ua)) return "in-app";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "other";
}

/** Lê o aparelho atual (só no navegador). */
export function currentHomeScreenEnv(): HomeScreenEnv {
  if (typeof window === "undefined") return "other";
  let standalone = false;
  try {
    standalone =
      window.matchMedia?.("(display-mode: standalone)").matches === true ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  } catch {
    standalone = false;
  }
  return detectHomeScreenEnv(window.navigator.userAgent || "", standalone);
}

const TITLE = "Vertexa na tela de início";

const BODY: Record<Exclude<HomeScreenEnv, "installed">, string> = {
  ios:
    "Deixe a Vertexa na tela de início, como um app: no Safari, toque em Compartilhar (o quadrado com a seta para cima), escolha “Adicionar à Tela de Início” e toque em Adicionar. Depois, abra sempre pelo ícone.",
  android:
    "Deixe a Vertexa na tela de início, como um app: no Chrome, toque nos três pontinhos (⋮) no canto de cima, escolha “Adicionar à tela inicial” ou “Instalar app” e confirme. Depois, abra sempre pelo ícone.",
  "in-app":
    "Você abriu a Vertexa por um link dentro de outro app. Para deixá-la na tela de início, toque nos três pontinhos ou em Compartilhar e escolha abrir no navegador (Safari no iPhone, Chrome no Android). Lá, use “Adicionar à tela de início” e, depois, abra sempre pelo ícone.",
  other:
    "Deixe a Vertexa na tela de início do celular, como um app. No iPhone: Safari › Compartilhar › “Adicionar à Tela de Início”. No Android: Chrome › três pontinhos (⋮) › “Adicionar à tela inicial”. Depois, abra sempre pelo ícone.",
};

/** Passo do tutorial para o aparelho, ou null se a Vertexa já foi aberta pelo atalho da tela de início. */
export function homeScreenStep(env: HomeScreenEnv): TourStep | null {
  if (env === "installed") return null;
  return { id: "tela-de-inicio", title: TITLE, body: BODY[env] };
}
