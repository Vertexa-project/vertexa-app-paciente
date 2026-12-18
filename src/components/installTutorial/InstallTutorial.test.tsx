import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

const api = vi.hoisted(() => ({
  config: { enabled: true, snoozeDays: 3, storeLinks: { ios: null, android: null } },
  done: false,
  log: vi.fn(async () => undefined),
}));

vi.mock("@/lib/api/installTutorial", () => ({
  getInstallTutorialConfig: async () => api.config,
  getMyInstallTutorialDone: async () => api.done,
  logInstallTutorialEvent: api.log,
}));
vi.mock("@/components/onboarding/tutorialContext", () => ({
  useOnboardingTutorialControls: () => ({ available: true, hasVideo: false, open: () => {}, openTour: () => {}, busy: false }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));

const { InstallTutorialProvider, __resetInstallTutorialAutoShowForTests } = await import("./InstallTutorial");
const { useInstallTutorial } = await import("./installTutorialContext");
const prompt = await import("@/lib/installTutorial/installPrompt");

const UA = {
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  iphoneChrome: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1",
  android: "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  desktop: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

function setUA(ua: string) {
  Object.defineProperty(window.navigator, "userAgent", { value: ua, configurable: true });
}

function Shortcut() {
  const t = useInstallTutorial();
  return t.available ? <button onClick={t.open}>Atalho</button> : <span>sem atalho</span>;
}

function renderAt(path = "/home") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <InstallTutorialProvider>
          <Shortcut />
        </InstallTutorialProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  api.config = { enabled: true, snoozeDays: 3, storeLinks: { ios: null, android: null } };
  api.done = false;
  api.log.mockClear();
  window.localStorage.clear();
  __resetInstallTutorialAutoShowForTests();
  prompt.__resetInstallPromptForTests();
  prompt.startInstallPromptCapture(window);
});
afterEach(() => setUA(UA.desktop));

describe("tutorial da tela de início (Quadro #3297)", () => {
  it("iPhone no Safari: abre no Início com a abertura e mostra a variante A com a seta do Compartilhar", async () => {
    setUA(UA.iphone);
    renderAt();
    expect(await screen.findByText("Deixe o Vertexa na sua tela de início")).toBeTruthy();
    fireEvent.click(screen.getByTestId("install-show-me"));
    expect(screen.getByTestId("install-tutorial").getAttribute("data-variant")).toBe("A");
    expect(screen.getAllByTestId("install-step")).toHaveLength(4);
    expect(screen.getByTestId("install-safari-arrow")).toBeTruthy();
    expect(api.log).toHaveBeenCalledWith("shown", "A");
  });

  it("não abre fora do Início nem no computador; computador fica sem atalho", async () => {
    setUA(UA.iphone);
    const a = renderAt("/profile");
    await screen.findByText("Atalho");
    expect(screen.queryByTestId("install-tutorial")).toBeNull();
    a.unmount();
    setUA(UA.desktop);
    renderAt();
    await screen.findByText("sem atalho");
    expect(screen.queryByTestId("install-tutorial")).toBeNull();
  });

  it("iPhone no Chrome: variante B com Copiar link e Já estou no Safari", async () => {
    setUA(UA.iphoneChrome);
    renderAt();
    fireEvent.click(await screen.findByTestId("install-show-me"));
    expect(screen.getByTestId("install-tutorial").getAttribute("data-variant")).toBe("B");
    expect(screen.getByTestId("install-copy").textContent).toBe("Copiar link");
    fireEvent.click(screen.getByTestId("install-in-safari"));
    expect(screen.getByTestId("install-tutorial").getAttribute("data-variant")).toBe("A");
  });

  it("Android com instalação: D chama a janela nativa; cancelar mostra F; aceitar marca como feito", async () => {
    setUA(UA.android);
    const make = (outcome: "accepted" | "dismissed") => {
      const ev = new Event("beforeinstallprompt") as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
      ev.prompt = vi.fn(async () => undefined);
      ev.userChoice = Promise.resolve({ outcome });
      return ev;
    };
    const first = make("dismissed");
    act(() => void window.dispatchEvent(first));
    renderAt();
    fireEvent.click(await screen.findByTestId("install-show-me"));
    expect(screen.getByTestId("install-tutorial").getAttribute("data-variant")).toBe("D");
    fireEvent.click(screen.getByTestId("install-native"));
    await waitFor(() => expect(screen.getByTestId("install-tutorial").getAttribute("data-variant")).toBe("F"));
    expect(first.prompt).toHaveBeenCalled();
    expect(api.log).toHaveBeenCalledWith("install_dismissed", "D");

    const second = make("accepted");
    act(() => void window.dispatchEvent(second));
    fireEvent.click(screen.getByText("Atalho"));
    expect(screen.getByTestId("install-tutorial").getAttribute("data-variant")).toBe("D");
    fireEvent.click(screen.getByTestId("install-native"));
    await waitFor(() => expect(screen.queryByTestId("install-tutorial")).toBeNull());
    expect(JSON.parse(window.localStorage.getItem("installTutorial") ?? "{}").status).toBe("done");
    expect(api.log).toHaveBeenCalledWith("install_accepted", "D");
  });

  it("Já adicionei grava no aparelho e não volta; Lembrar depois guarda o prazo da configuração", async () => {
    setUA(UA.iphone);
    const r = renderAt();
    fireEvent.click(await screen.findByTestId("install-show-me"));
    fireEvent.click(screen.getByTestId("install-done"));
    expect(screen.queryByTestId("install-tutorial")).toBeNull();
    expect(JSON.parse(window.localStorage.getItem("installTutorial") ?? "{}").status).toBe("done");
    r.unmount();
    __resetInstallTutorialAutoShowForTests();
    const r1 = renderAt();
    await screen.findByText("Atalho");
    expect(screen.queryByTestId("install-tutorial")).toBeNull();
    r1.unmount();

    window.localStorage.clear();
    __resetInstallTutorialAutoShowForTests();
    api.config = { ...api.config, snoozeDays: 5 };
    const before = Date.now();
    const r2 = renderAt();
    fireEvent.click(await screen.findByTestId("install-close"));
    const until = JSON.parse(window.localStorage.getItem("installTutorial") ?? "{}").snoozeUntil as number;
    expect(until).toBeGreaterThanOrEqual(before + 5 * 86_400_000);
    expect(api.log).toHaveBeenCalledWith("snoozed", "A");
    r2.unmount();
  });

  it("configuração desligada: não abre e o atalho some", async () => {
    setUA(UA.iphone);
    api.config = { ...api.config, enabled: false };
    renderAt();
    await screen.findByText("sem atalho");
    expect(screen.queryByTestId("install-tutorial")).toBeNull();
  });

  it("já adicionado em outro aparelho (servidor): não abre sozinho, mas o atalho abre", async () => {
    setUA(UA.iphone);
    api.done = true;
    renderAt();
    fireEvent.click(await screen.findByText("Atalho"));
    expect(screen.getByTestId("install-tutorial").getAttribute("data-variant")).toBe("A");
    expect(api.log).not.toHaveBeenCalledWith("shown", expect.anything());
  });
});
