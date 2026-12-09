import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PlanBlocks } from "./PlanBlocks";

describe("PlanBlocks", () => {
  it("mostra o tipo, o nome, o resumo e a observação de cada bloco; semana traz 'vezes por semana'", () => {
    render(
      <>
        <PlanBlocks title="Aquecimento, cardio e mobilidade" testId="dia" blocks={[
          { id: "1", kind: "aquecimento", name: "Esteira", summary: "5 min · Leve" },
          { id: "2", kind: "cardio", name: "Bike", summary: "15 min · FC 120–140 bpm", notes: "sem pressa" },
        ]} />
        <PlanBlocks title="Na semana" testId="semana" blocks={[{ id: "w", kind: "mobilidade", name: "Mobilidade de tornozelo", summary: "2 × 30 s · Tornozelo", frequency: "Todos os dias" }]} />
      </>,
    );
    const rows = screen.getAllByTestId("plan-block");
    expect(rows).toHaveLength(3);
    expect(rows[0].textContent).toContain("AquecimentoEsteira5 min · Leve");
    expect(rows[1].textContent).toContain("15 min · FC 120–140 bpm");
    expect(rows[1].textContent).toContain("sem pressa");
    expect(screen.getByTestId("semana").textContent).toContain("Mobilidade · Todos os dias");
  });
  it("sem blocos não desenha nada", () => {
    const { container } = render(<PlanBlocks title="x" testId="v" blocks={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
