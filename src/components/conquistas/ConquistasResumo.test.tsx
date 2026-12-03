import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const st = vi.hoisted(() => ({ ach: null as unknown, navigate: vi.fn() }));
vi.mock("@/lib/api", () => ({ getMyAchievements: vi.fn(async () => st.ach) }));
vi.mock("react-router-dom", async (o) => ({ ...(await o<typeof import("react-router-dom")>()), useNavigate: () => st.navigate }));
const { default: ConquistasResumo } = await import("./ConquistasResumo");
const row = (kind: string, key: string, em: string) => ({ kind, key, nivel: kind === "selo" ? 0 : 1, bonus_meters: 0, conquistado_em: em, visto_em: null });
const renderIt = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><ConquistasResumo /></MemoryRouter></QueryClientProvider>);
beforeEach(() => st.navigate.mockClear());

describe("Selos no Perfil", () => {
  it("mostra a contagem e as miniaturas dos selos mais recentes; toque leva ao Passaporte", async () => {
    st.ach = { enabled: true, items: [row("selo", "exp-natal", "2026-12-24T12:00:00Z"), row("selo", "marco-primeira-escalada", "2026-12-24T12:00:00Z"), row("medalha", "sequencia-7", "2026-12-03T12:00:00Z")], progress: {}, medal_animated_today: false, altitude: null };
    const { container } = renderIt();
    expect(await screen.findByTestId("perfil-conquistas-contagem")).toHaveTextContent("2 de 23 selos · 1 de 21 medalhas");
    expect(container.querySelectorAll("img")).toHaveLength(2);
    fireEvent.click(screen.getByTestId("perfil-conquistas"));
    expect(st.navigate).toHaveBeenCalledWith("/expeditions?aba=selos");
  });
  it("sem nada conquistado, mostra 0 de 23 e convida a chegar ao primeiro cume; sem Expedições na clínica, não aparece", async () => {
    st.ach = { enabled: true, items: [], progress: {}, medal_animated_today: false, altitude: null };
    const a = renderIt(); expect(await screen.findByTestId("perfil-conquistas-contagem")).toHaveTextContent("0 de 23 selos · 0 de 21 medalhas"); expect(screen.getByTestId("perfil-conquistas-convite")).toHaveTextContent("primeira expedição"); a.unmount();
    st.ach = { enabled: false, items: [], progress: {}, medal_animated_today: false, altitude: null };
    const { container } = renderIt(); await new Promise((r) => setTimeout(r, 20));
    expect(container.querySelector('[data-testid="perfil-conquistas"]')).toBeNull();
  });
});
