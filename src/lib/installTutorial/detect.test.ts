import { describe, expect, it } from "vitest";

import { detectDevice, isStandaloneDisplay, manualVariant, pickVariant, showSamsungHint } from "./detect";

const UA = {
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  iphoneInstagram:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.0 (iPhone14,5; iOS 18_1; pt_BR)",
  ipadAsMac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  androidChrome:
    "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  samsung:
    "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
  androidInstagram:
    "Mozilla/5.0 (Linux; Android 14; SM-S918B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 Instagram 357.0.0.0",
  androidFirefox: "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0",
  desktop: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

describe("tutorial da tela de início: variante por aparelho (Quadro #3297)", () => {
  it("iPhone no Safari → A", () => {
    expect(pickVariant(detectDevice(UA.iphoneSafari), false)).toBe("A");
  });
  it("iPad que se diz Mac (MacIntel com toque) → A; Mac sem toque → computador", () => {
    expect(pickVariant(detectDevice(UA.ipadAsMac, "MacIntel", 5), false)).toBe("A");
    expect(pickVariant(detectDevice(UA.ipadAsMac, "MacIntel", 0), false)).toBeNull();
  });
  it("iPhone no Chrome ou no Instagram → B (o Instagram com a linha do app)", () => {
    expect(pickVariant(detectDevice(UA.iphoneChrome), false)).toBe("B");
    const insta = detectDevice(UA.iphoneInstagram);
    expect(pickVariant(insta, false)).toBe("B");
    expect(insta.inApp).toBe(true);
    expect(detectDevice(UA.iphoneChrome).inApp).toBe(false);
  });
  it("Android dentro de outro app → C, mesmo com instalação oferecida", () => {
    expect(pickVariant(detectDevice(UA.androidInstagram), true)).toBe("C");
  });
  it("Android com o evento de instalação → D; ao cancelar volta para E ou F", () => {
    expect(pickVariant(detectDevice(UA.androidChrome), true)).toBe("D");
    expect(manualVariant(detectDevice(UA.androidChrome))).toBe("F");
    expect(pickVariant(detectDevice(UA.samsung), true)).toBe("D");
    expect(manualVariant(detectDevice(UA.samsung))).toBe("E");
  });
  it("Samsung Internet → E; Chrome no Android → F sem a linha do Samsung", () => {
    expect(pickVariant(detectDevice(UA.samsung), false)).toBe("E");
    const chrome = detectDevice(UA.androidChrome);
    expect(pickVariant(chrome, false)).toBe("F");
    expect(showSamsungHint(chrome)).toBe(false);
  });
  it("Android com navegador não identificado → F com 'Usa Samsung Internet?'", () => {
    const ff = detectDevice(UA.androidFirefox);
    expect(pickVariant(ff, false)).toBe("F");
    expect(showSamsungHint(ff)).toBe(true);
  });
  it("computador → sem tutorial", () => {
    expect(pickVariant(detectDevice(UA.desktop, "Win32", 0), true)).toBeNull();
  });
  it("aberto pelo ícone: display-mode standalone ou navigator.standalone do iPhone", () => {
    const mm = (on: boolean) => ((q: string) => ({ matches: on && q.includes("standalone") })) as unknown as Window["matchMedia"];
    expect(isStandaloneDisplay({ matchMedia: mm(true), navigator: {} as Navigator })).toBe(true);
    expect(isStandaloneDisplay({ matchMedia: mm(false), navigator: { standalone: true } as unknown as Navigator })).toBe(true);
    expect(isStandaloneDisplay({ matchMedia: mm(false), navigator: {} as Navigator })).toBe(false);
  });
});
