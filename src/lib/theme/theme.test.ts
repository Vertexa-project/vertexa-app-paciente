import { describe, expect, it, beforeEach } from "vitest";
import { applyTheme, readTheme, setTheme, THEME_KEY } from "./theme";

describe("tema do app (Quadro #3445)", () => {
  beforeEach(() => { localStorage.clear(); document.documentElement.removeAttribute("data-theme"); });
  it("padrão escuro; claro guardado no aparelho e aplicado no data-theme do html", () => {
    expect(readTheme()).toBe("dark");
    setTheme("light");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    applyTheme("dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});
