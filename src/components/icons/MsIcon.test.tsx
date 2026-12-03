import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect } from "vitest";
import { MsIcon, AchievementSeal } from "@/components/icons";
import { MS_PATHS } from "./msPaths";
import BottomNav from "@/components/BottomNav";
import { ACHIEVEMENT_ICON, PHASE_ICON, ACTIVITY_ICON, AUTO_ACTION_ICON } from "@/lib/msIconMaps";

// Quadro #2279: emojis e ícones do lucide trocados por Material Symbols Rounded (peso 300, 24 px).
describe("Material Symbols do app do paciente", () => {
  it("contorno por padrão e preenchido com filled, em 24 px", () => {
    const { container, rerender } = render(<MsIcon name="home" />);
    const svg = container.querySelector("svg")!;
    expect(svg.getAttribute("width")).toBe("24");
    expect(svg.querySelector("path")!.getAttribute("d")).toBe(MS_PATHS.home.o);
    rerender(<MsIcon name="home" filled />);
    expect(container.querySelector("path")!.getAttribute("d")).toBe(MS_PATHS.home.f);
  });

  it("todo nome dos mapas existe no pacote de ícones", () => {
    for (const m of [ACHIEVEMENT_ICON, PHASE_ICON, ACTIVITY_ICON, AUTO_ACTION_ICON]) {
      for (const n of Object.values(m)) expect(MS_PATHS[n]).toBeDefined();
    }
  });

  it("barra inferior: só a aba ativa vem preenchida e laranja", () => {
    const { container } = render(<MemoryRouter initialEntries={["/journey"]}><BottomNav /></MemoryRouter>);
    const icons = [...container.querySelectorAll("svg[data-ms-icon]")];
    expect(icons.map((i) => i.getAttribute("data-ms-icon"))).toEqual(["home", "route", "trending_up", "assignment", "person"]);
    const filled = icons.filter((i) => i.getAttribute("data-ms-fill") === "1");
    expect(filled.map((i) => i.getAttribute("data-ms-icon"))).toEqual(["route"]);
    expect(filled[0].getAttribute("class")).toContain("text-primary");
  });

  it("selo: desbloqueado preenchido em laranja; bloqueado em contorno tracejado", () => {
    const on = render(<AchievementSeal code="first_workout" unlocked />).container;
    expect(on.querySelector("[data-seal]")!.className).toContain("bg-[#FE4927]");
    expect(on.querySelector("svg")!.getAttribute("data-ms-fill")).toBe("1");
    expect(on.querySelector("svg")!.getAttribute("data-ms-icon")).toBe("fitness_center");
    const off = render(<AchievementSeal code="weight_target" unlocked={false} />).container;
    expect(off.querySelector("[data-seal]")!.className).toContain("border-dashed");
    expect(off.querySelector("svg")!.getAttribute("data-ms-fill")).toBe("0");
    expect(off.querySelector("svg")!.getAttribute("data-ms-icon")).toBe("award_star");
  });
});
