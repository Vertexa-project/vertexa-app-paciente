import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { useOnboardingTutorialControls } from "./tutorialContext";
import { TOUR_VERSION } from "@/lib/onboarding/tourEngine";

const state = vi.hoisted(() => ({
  seen: undefined as number | undefined,
  video: null as null | { title: string; kind: "file" | "youtube"; src: string },
  mutate: vi.fn(),
}));

vi.mock("@/hooks/useOnboardingTutorial", () => ({
  useTourSeenVersion: () => ({ data: state.seen }),
  useTutorialVideo: () => ({ data: state.video }),
  useMarkTourSeen: () => ({ mutate: state.mutate, isPending: false }),
}));

const { OnboardingTutorialProvider } = await import("./OnboardingTutorial");

function MenuButton() {
  const t = useOnboardingTutorialControls();
  return <button onClick={t.open}>Tutorial</button>;
}

function PostButton() {
  const t = useOnboardingTutorialControls();
  return <button onClick={t.openTour}>Aprenda</button>;
}

function renderShell() {
  return render(
    <OnboardingTutorialProvider>
      <MenuButton />
      <PostButton />
    </OnboardingTutorialProvider>,
  );
}

beforeEach(() => {
  state.seen = TOUR_VERSION;
  state.video = null;
  state.mutate.mockReset();
});

describe("OnboardingTutorialProvider", () => {
  it("cadastro antigo que nunca viu o passo a passo: abre sozinho, mesmo sem vídeo", async () => {
    state.seen = 0;
    renderShell();
    expect(await screen.findByTestId("tour-popover")).toBeTruthy();
    expect(screen.getByTestId("tour-counter").textContent).toMatch(/^1 de \d+$/);
  });

  it("Pular marca como visto na versão atual e fecha", async () => {
    state.seen = 0;
    renderShell();
    fireEvent.click(await screen.findByRole("button", { name: "Pular" }));
    expect(state.mutate).toHaveBeenCalledWith(TOUR_VERSION);
    expect(screen.queryByTestId("tour-popover")).toBeNull();
  });

  it("Esc também fecha e marca", async () => {
    state.seen = 0;
    renderShell();
    await screen.findByTestId("tour-popover");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(state.mutate).toHaveBeenCalledWith(TOUR_VERSION);
    expect(screen.queryByTestId("tour-popover")).toBeNull();
  });

  it("quem já viu a versão atual não vê sozinho; versão nova do tour mostra de novo", () => {
    renderShell();
    expect(screen.queryByTestId("tour-popover")).toBeNull();
    state.seen = TOUR_VERSION - 1;
    renderShell();
    expect(screen.getAllByTestId("tour-popover").length).toBe(1);
  });

  it("enquanto o servidor não respondeu, não abre", () => {
    state.seen = undefined;
    renderShell();
    expect(screen.queryByTestId("tour-popover")).toBeNull();
  });

  it("botão Tutorial sem vídeo: só 'Ver passo a passo'; reabrir não grava de novo", async () => {
    renderShell();
    fireEvent.click(screen.getByText("Tutorial"));
    expect(await screen.findByTestId("tutorial-chooser")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Ver vídeo/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Ver passo a passo/ }));
    expect(await screen.findByTestId("tour-popover")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pular" }));
    expect(state.mutate).not.toHaveBeenCalled();
  });

  it("com vídeo de arquivo: oferece 'Ver vídeo' e toca no <video>", async () => {
    state.video = { title: "Comece por aqui", kind: "file", src: "https://x/v.mp4" };
    renderShell();
    fireEvent.click(screen.getByText("Tutorial"));
    fireEvent.click(await screen.findByRole("button", { name: /Ver vídeo/ }));
    expect(await screen.findByText("Comece por aqui")).toBeTruthy();
    expect(screen.getByLabelText("Vídeo do tutorial")).toHaveAttribute("src", "https://x/v.mp4");
  });

  it("com link do YouTube: abre o vídeo embutido (iframe)", async () => {
    state.video = {
      title: "",
      kind: "youtube",
      src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0",
    };
    renderShell();
    fireEvent.click(screen.getByText("Tutorial"));
    fireEvent.click(await screen.findByRole("button", { name: /Ver vídeo/ }));
    const frame = await screen.findByTitle("Vídeo do tutorial");
    expect(frame.tagName).toBe("IFRAME");
    expect(frame).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0");
  });

  it("«Aprenda a usar o app» (Novidades) abre direto o passo a passo, sem a escolha, mesmo com vídeo", async () => {
    state.video = { title: "Vídeo", kind: "file", src: "https://x/v.mp4" };
    renderShell();
    fireEvent.click(screen.getByText("Aprenda"));
    expect(await screen.findByTestId("tour-popover")).toBeTruthy();
    expect(screen.queryByTestId("tutorial-chooser")).toBeNull();
  });
});
