import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import BottomNav from "@/components/BottomNav";
import { TourPopover } from "./TourPopover";
import { PATIENT_TOUR_STEPS } from "./patientTourSteps";

const steps = [
  { id: "a", title: "Primeiro", body: "Texto um" },
  { id: "b", title: "Segundo", body: "Texto dois", targets: ['[data-tour="alvo"]'] },
  { id: "c", title: "Terceiro", body: "Texto três" },
];

afterEach(() => {
  document.querySelectorAll('[data-tour="alvo"]').forEach((n) => n.remove());
});

describe("TourPopover", () => {
  it("mostra 'n de N', navega com Próximo/Voltar e conclui no último passo", () => {
    const onClose = vi.fn();
    render(<TourPopover steps={steps} onClose={onClose} />);
    expect(screen.getByTestId("tour-counter").textContent).toBe("1 de 3");
    expect(screen.getByText("Primeiro")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Voltar" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Próximo" }));
    expect(screen.getByTestId("tour-counter").textContent).toBe("2 de 3");
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(screen.getByText("Primeiro")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Próximo" }));
    fireEvent.click(screen.getByRole("button", { name: "Próximo" }));
    expect(screen.getByText("Terceiro")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Concluir" }));
    expect(onClose).toHaveBeenCalledWith("done");
  });

  it("Pular e Esc fecham em qualquer passo", () => {
    const onClose = vi.fn();
    render(<TourPopover steps={steps} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Próximo" }));
    fireEvent.click(screen.getByRole("button", { name: "Pular" }));
    expect(onClose).toHaveBeenLastCalledWith("skip");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("setas do teclado andam entre os passos", () => {
    render(<TourPopover steps={steps} onClose={vi.fn()} />);
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText("Segundo")).toBeTruthy();
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(screen.getByText("Primeiro")).toBeTruthy();
  });

  it("destaca o alvo visível e fica no centro quando ele não existe", () => {
    const alvo = document.createElement("button");
    alvo.setAttribute("data-tour", "alvo");
    alvo.getBoundingClientRect = () =>
      ({ top: 700, left: 20, right: 90, bottom: 764, width: 70, height: 64, x: 20, y: 700, toJSON: () => ({}) }) as DOMRect;
    document.body.appendChild(alvo);
    render(<TourPopover steps={steps} onClose={vi.fn()} />);
    expect(screen.queryByTestId("tour-spotlight")).toBeNull(); // passo 1 não tem alvo
    fireEvent.click(screen.getByRole("button", { name: "Próximo" }));
    const spot = screen.getByTestId("tour-spotlight");
    expect(spot.style.top).toBe("694px");
    expect(spot.style.width).toBe("82px");
    alvo.remove();
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    fireEvent.click(screen.getByRole("button", { name: "Próximo" }));
    expect(screen.queryByTestId("tour-spotlight")).toBeNull();
    expect(screen.getByText("Texto dois")).toBeTruthy();
  });

  it("o balão cabe numa tela de 390 px", () => {
    Object.defineProperty(window, "innerWidth", { value: 390, configurable: true });
    render(<TourPopover steps={steps} onClose={vi.fn()} />);
    const card = screen.getByRole("dialog");
    expect(parseFloat(card.style.width)).toBeLessThanOrEqual(366);
    expect(parseFloat(card.style.left)).toBeGreaterThanOrEqual(12);
  });
});

describe("passos do paciente", () => {
  it("tem de 4 a 7 passos, com ids únicos e texto curto", () => {
    expect(PATIENT_TOUR_STEPS.length).toBeGreaterThanOrEqual(4);
    expect(PATIENT_TOUR_STEPS.length).toBeLessThanOrEqual(7);
    expect(new Set(PATIENT_TOUR_STEPS.map((s) => s.id)).size).toBe(PATIENT_TOUR_STEPS.length);
    for (const s of PATIENT_TOUR_STEPS) expect(s.body.length).toBeLessThanOrEqual(200);
  });

  it("todo alvo de aba aponta para algo que existe de verdade no BottomNav", () => {
    const { container } = render(
      <MemoryRouter>
        <BottomNav />
      </MemoryRouter>,
    );
    for (const s of PATIENT_TOUR_STEPS) {
      for (const sel of s.targets ?? []) {
        if (sel.includes("chat-button")) continue; // botão flutuante: coberto no teste do FloatingChatButton
        expect(container.querySelector(sel), `${s.id}: ${sel}`).not.toBeNull();
      }
    }
  });
});
