import { describe, expect, it } from "vitest";
import { detectHomeScreenEnv, homeScreenStep } from "./homeScreen";
import { patientTourSteps, PATIENT_TOUR_STEPS } from "@/components/onboarding/patientTourSteps";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const WHATSAPP_IOS = IPHONE + " WhatsApp/24.20.79";
const INSTAGRAM = ANDROID + " Instagram 350.0.0.0 Android";

describe("tela de início (Quadro #3121)", () => {
  it("reconhece o aparelho e o navegador embutido", () => {
    expect(detectHomeScreenEnv(IPHONE, false)).toBe("ios");
    expect(detectHomeScreenEnv(ANDROID, false)).toBe("android");
    expect(detectHomeScreenEnv(WHATSAPP_IOS, false)).toBe("in-app");
    expect(detectHomeScreenEnv(INSTAGRAM, false)).toBe("in-app");
    expect(detectHomeScreenEnv("Mozilla/5.0 (X11; Linux x86_64)", false)).toBe("other");
    expect(detectHomeScreenEnv(ANDROID, true)).toBe("installed");
  });

  it("texto certo para cada aparelho", () => {
    expect(homeScreenStep("ios")?.body).toMatch(/Safari.*Compartilhar.*Adicionar à Tela de Início/);
    expect(homeScreenStep("android")?.body).toMatch(/Chrome.*três pontinhos.*Adicionar à tela inicial/);
    expect(homeScreenStep("in-app")?.body).toMatch(/abrir no navegador/);
    expect(homeScreenStep("installed")).toBeNull();
  });

  it("entra logo depois das boas-vindas e some quando já abriu pelo ícone", () => {
    const steps = patientTourSteps("android");
    expect(steps.map((s) => s.id).slice(0, 3)).toEqual(["boas-vindas", "tela-de-inicio", "hoje"]);
    expect(steps).toHaveLength(PATIENT_TOUR_STEPS.length + 1);
    expect(patientTourSteps("installed")).toEqual(PATIENT_TOUR_STEPS);
  });
});
