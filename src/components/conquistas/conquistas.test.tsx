import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { Medalhas } from "./Medalhas";
import { Passaporte } from "./Passaporte";

const api = {
  config: vi.fn(),
  medalhaSVG: (id: string, o?: { bloqueado?: boolean }) => `<svg data-id="${id}" data-bloq="${o?.bloqueado ? 1 : 0}"></svg>`,
  passaporteHTML: (c: Record<string, string>) => `<div data-testid="pp" data-n="${Object.keys(c).length}"></div>`,
};
vi.mock("@/lib/conquistas/loader", () => ({ carregarConquistas: () => Promise.resolve(api) }));

beforeEach(() => vi.clearAllMocks());

describe("Medalhas", () => {
  it("separa as medalhas pelos 4 níveis, com o bônus de altitude, e esconde passos e maratona (Quadro #3122)", async () => {
    render(<Medalhas medalhas={{}} />);
    await waitFor(() => expect(screen.getByTestId("medalhas-nivel-1")).toBeTruthy());
    expect(screen.getByTestId("medalhas-nivel-1").textContent).toContain("+100 m de altitude");
    expect(screen.getByTestId("medalhas-nivel-2").textContent).toContain("+300 m de altitude");
    expect(screen.getByTestId("medalhas-nivel-3").textContent).toContain("+600 m de altitude");
    expect(screen.getByTestId("medalhas-nivel-4").textContent).toContain("+1.000 m de altitude");
    expect(screen.queryByText("Maratona da Semana")).toBeNull();
    expect(screen.queryByText("10 Mil Passos")).toBeNull();
  });

  it("mostra 20 visíveis (passos ocultas), ganha com data e não ganha com barra de progresso", async () => {
    const { container } = render(<Medalhas medalhas={{ "sequencia-7": "2026-03-21", "passos-10k": "2026-03-22" }} progresso={{ "escalada-10": [7, 10] }} />);
    await waitFor(() => expect(container.querySelectorAll("li")).toHaveLength(20));
    expect(container.querySelector('[data-id="passos-10k"]')).toBeNull();
    expect(screen.getByText("21/03/2026")).toBeTruthy();
    expect(screen.getByText("1 de 20")).toBeTruthy();
    expect(container.querySelector('[data-id="sequencia-7"]')?.getAttribute("data-bloq")).toBe("0");
    expect(container.querySelector('[data-id="escalada-10"]')?.getAttribute("data-bloq")).toBe("1");
    const barra = container.querySelector('[aria-label="Progresso: 10ª Escalada"]');
    expect(barra?.getAttribute("aria-valuenow")).toBe("70");
    expect(screen.getByText("7 de 10")).toBeTruthy();
  });
});

describe("Passaporte", () => {
  it("só repassa selos conhecidos com data válida", async () => {
    render(<Passaporte selos={{ "exp-natal": "2026-12-24", "exp-fantasma": "2026-01-01", "marco-everest": "<img onerror=x>" }} />);
    await waitFor(() => expect(screen.getByTestId("pp").getAttribute("data-n")).toBe("1"));
  });
});
