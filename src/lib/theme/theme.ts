// Tema do app (Quadro #3445): data-theme do <html> (dark | light), guardado no aparelho. O padrão é o escuro de sempre.
import { useCallback, useSyncExternalStore } from "react";

export type AppTheme = "dark" | "light";
export const THEME_KEY = "vertexa-theme";
const THEME_COLOR: Record<AppTheme, string> = { dark: "#0B0B0C", light: "#F4F3F0" }; // = --bg do cores.css

export function readTheme(): AppTheme {
  try {
    return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function applyTheme(t: AppTheme): void {
  const html = document.documentElement;
  html.setAttribute("data-theme", t);
  html.classList.toggle("dark", t === "dark");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[t]);
}

const listeners = new Set<() => void>();
export function setTheme(t: AppTheme): void {
  try {
    localStorage.setItem(THEME_KEY, t);
  } catch {
    /* aparelho sem armazenamento: vale só nesta abertura */
  }
  applyTheme(t);
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const current = (): AppTheme => (document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");

export function useAppTheme(): [AppTheme, (t: AppTheme) => void] {
  const t = useSyncExternalStore(subscribe, current, () => "dark" as AppTheme);
  return [t, useCallback((n: AppTheme) => setTheme(n), [])];
}
