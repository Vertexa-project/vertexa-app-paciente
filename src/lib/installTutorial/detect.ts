/**
 * Tutorial "Adicione o Vertexa à sua tela de início" (Quadro #3297). Escolhe a variante pelo aparelho
 * e pelo navegador (especificação, seção 3). O user agent serve só para escolher o texto.
 * Funções puras, sem React e sem `window`.
 *
 *   A: iPhone/iPad no Safari            B: iPhone em outro navegador ou dentro de app
 *   C: Android dentro de outro app      D: Android com instalação em 1 toque (beforeinstallprompt)
 *   E: Samsung Internet                 F: Chrome no Android (ou navegador não identificado)
 */
export type InstallVariant = "A" | "B" | "C" | "D" | "E" | "F";

export interface DeviceInfo {
  os: "ios" | "android" | "desktop";
  /** Navegador embutido de outro app (Instagram, Facebook, WhatsApp...). */
  inApp: boolean;
  browser: "safari" | "ios-other" | "samsung" | "chrome" | "unknown";
}

/** Navegadores embutidos de apps; no Android, `; wv)` marca a WebView de qualquer app. */
const IN_APP_UA = /Instagram|FBAN|FBAV|FB_IAB|FBIOS|WhatsApp|Line\/|TikTok|musical_ly|Snapchat|LinkedInApp|Twitter|; wv\)/i;
const IOS_OTHER_BROWSER = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|YaBrowser|DuckDuckGo/i;
const ANDROID_NOT_CHROME = /SamsungBrowser|EdgA|OPR\/|Firefox|YaBrowser|MiuiBrowser|HuaweiBrowser|HeyTapBrowser|UCBrowser|DuckDuckGo|Brave|Vivaldi/i;

export function detectDevice(ua: string, platform = "", maxTouchPoints = 0): DeviceInfo {
  const ipadAsMac = platform === "MacIntel" && maxTouchPoints > 1;
  const inApp = IN_APP_UA.test(ua);
  if (/iPhone|iPad|iPod/i.test(ua) || ipadAsMac) {
    return { os: "ios", inApp, browser: IOS_OTHER_BROWSER.test(ua) ? "ios-other" : "safari" };
  }
  if (/Android/i.test(ua)) {
    let browser: DeviceInfo["browser"] = "unknown";
    if (/SamsungBrowser/i.test(ua)) browser = "samsung";
    else if (/Chrome\/\d/i.test(ua) && !ANDROID_NOT_CHROME.test(ua)) browser = "chrome";
    return { os: "android", inApp, browser };
  }
  return { os: "desktop", inApp, browser: "unknown" };
}

/** Variante sem a instalação em 1 toque (usada também quando o paciente cancela a janela nativa). */
export function manualVariant(device: DeviceInfo): InstallVariant | null {
  if (device.os === "ios") return device.inApp || device.browser !== "safari" ? "B" : "A";
  if (device.os === "android") {
    if (device.inApp) return "C";
    return device.browser === "samsung" ? "E" : "F";
  }
  return null; // computador: o tutorial não aparece
}

/** Variante do tutorial para o aparelho; null no computador. */
export function pickVariant(device: DeviceInfo, canPromptInstall: boolean): InstallVariant | null {
  if (device.os === "android" && !device.inApp && canPromptInstall) return "D";
  return manualVariant(device);
}

/** Na variante F, mostrar "Usa Samsung Internet? Toque aqui" quando não deu para saber o navegador. */
export function showSamsungHint(device: DeviceInfo): boolean {
  return device.os === "android" && device.browser === "unknown";
}

/** O app está aberto pelo ícone da tela de início? */
export function isStandaloneDisplay(win: Pick<Window, "matchMedia" | "navigator"> | undefined): boolean {
  if (!win) return false;
  try {
    return (
      win.matchMedia?.("(display-mode: standalone)").matches === true ||
      win.matchMedia?.("(display-mode: fullscreen)").matches === true ||
      (win.navigator as Navigator & { standalone?: boolean }).standalone === true
    );
  } catch {
    return false;
  }
}
